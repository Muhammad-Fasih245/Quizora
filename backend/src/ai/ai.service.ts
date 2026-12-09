import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import axios from 'axios';
import { EntityManager, In, Repository } from 'typeorm';
import { AttemptStatus, Difficulty, QuizMode, UserRole } from '../common/enums';
import { AttemptAnswer } from '../entities/attempt-answer.entity';
import { Category } from '../entities/category.entity';
import { Question } from '../entities/question.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { Quiz } from '../entities/quiz.entity';
import { User } from '../entities/user.entity';
import {
  getFallbackModelMetrics,
  normalizeAvgTime,
  predictDifficulty,
} from './difficulty-classifier';

interface AnswerTelemetryRow {
  question_id: string;
  declared_difficulty: Difficulty;
  is_correct: boolean;
  selected_option_id: string | null;
  time_spent_seconds: number;
  attempt_percentage: number;
}

interface ComputedQuestionTelemetry {
  question_id: string;
  declared_difficulty: Difficulty;
  error_rate: number;
  normalized_time: number;
  skip_rate: number;
  discrimination_index: number;
  avg_time_seconds: number;
  attempt_count: number;
}

interface FastApiPredictionItem {
  question_id: string;
  ai_predicted_difficulty: Difficulty;
  ai_confidence: number;
  is_drift: boolean;
}

interface FastApiPredictResponse {
  predictions: FastApiPredictionItem[];
  feature_importances: Record<string, number>;
}

export interface AiModelMetricsResponse {
  model_name: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  confusion_matrix: number[][];
  labels: Difficulty[];
  feature_importances: Record<string, number>;
  dataset_size?: number;
  train_size?: number;
  test_size?: number;
  source: 'python-ml' | 'fallback';
}

export interface WeakTopicInsight {
  category_id: string;
  category_name: string;
  accuracy: number | null;
  avg_time: number;
  attempts_count: number;
  status: 'CRITICAL' | 'NEEDS_PRACTICE' | 'MASTERED';
  priority_score: number;
  recommendation_reason: string;
  weak_question_ids: string[];
}

interface FastApiRecommendResponse {
  student_id: string;
  weak_topic_insights: WeakTopicInsight[];
  ranked_quizzes: Array<{
    quiz_id: string;
    title: string;
    description: string;
    category_id: string;
    category_name: string;
    mode: QuizMode;
    duration_minutes: number;
    total_questions: number;
    passing_score: number;
    deadline_at: string | null;
    category_accuracy: number | null;
    priority_score: number;
    recommendation_reason: string;
  }>;
  recommended_question_ids: string[];
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @InjectRepository(Question)
    private readonly questionRepo: Repository<Question>,
    @InjectRepository(AttemptAnswer)
    private readonly answerRepo: Repository<AttemptAnswer>,
    @InjectRepository(QuizAttempt)
    private readonly attemptRepo: Repository<QuizAttempt>,
    @InjectRepository(Quiz)
    private readonly quizRepo: Repository<Quiz>,
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  private getAiServiceUrl(): string {
    const raw =
      this.configService?.get<string>('AI_SERVICE_URL') ??
      process.env.AI_SERVICE_URL ??
      'http://localhost:8000';
    return raw.replace(/\/+$/, '');
  }

  private async callFastApiPost<TReq, TRes>(
    path: string,
    payload: TReq,
  ): Promise<TRes | null> {
    try {
      const { data } = await axios.post<TRes>(
        `${this.getAiServiceUrl()}${path}`,
        payload,
        { timeout: 3500 },
      );
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `FastAPI service unavailable for POST ${path} (${msg}); using TypeScript fallback.`,
      );
      return null;
    }
  }

  private async callFastApiGet<TRes>(path: string): Promise<TRes | null> {
    try {
      const { data } = await axios.get<TRes>(
        `${this.getAiServiceUrl()}${path}`,
        { timeout: 3500 },
      );
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `FastAPI service unavailable for GET ${path} (${msg}); using TypeScript fallback.`,
      );
      return null;
    }
  }

  /**
   * Computes released-only empirical telemetry per question, including psychometric
   * discrimination index across upper vs lower performing attempts. Excludes
   * in-progress, unreleased, and invalidated attempts.
   */
  private async computeReleasedQuestionTelemetry(
    questionIds?: string[],
    manager?: EntityManager,
  ): Promise<Map<string, ComputedQuestionTelemetry>> {
    const answerRepository = manager
      ? manager.getRepository(AttemptAnswer)
      : this.answerRepo;

    const qb = answerRepository
      .createQueryBuilder('aa')
      .innerJoin('aa.attempt', 'attempt')
      .innerJoin('aa.question', 'q')
      .select('aa.question_id', 'question_id')
      .addSelect('q.declared_difficulty', 'declared_difficulty')
      .addSelect('aa.is_correct', 'is_correct')
      .addSelect('aa.selected_option_id', 'selected_option_id')
      .addSelect('aa.time_spent_seconds', 'time_spent_seconds')
      .addSelect('attempt.percentage', 'attempt_percentage')
      .where('attempt.status != :inProgress', {
        inProgress: AttemptStatus.IN_PROGRESS,
      })
      .andWhere('attempt.status != :invalidated', {
        invalidated: AttemptStatus.INVALIDATED,
      })
      .andWhere('attempt.is_result_released = :released', { released: true });

    if (questionIds && questionIds.length > 0) {
      qb.andWhere('aa.question_id IN (:...questionIds)', { questionIds });
    }

    const rows = await qb.getRawMany<AnswerTelemetryRow>();
    const grouped = new Map<string, AnswerTelemetryRow[]>();

    for (const row of rows) {
      const list = grouped.get(row.question_id) ?? [];
      list.push(row);
      grouped.set(row.question_id, list);
    }

    const result = new Map<string, ComputedQuestionTelemetry>();

    for (const [qId, qRows] of grouped.entries()) {
      const total = qRows.length;
      if (total <= 0) continue;

      let incorrectCount = 0;
      let skipCount = 0;
      let totalTime = 0;

      for (const r of qRows) {
        if (!r.is_correct) incorrectCount += 1;
        if (!r.selected_option_id) skipCount += 1;
        totalTime += Number(r.time_spent_seconds ?? 0);
      }

      const sortedByScore = [...qRows].sort(
        (a, b) =>
          Number(b.attempt_percentage ?? 0) - Number(a.attempt_percentage ?? 0),
      );
      let discriminationIndex = 0.2;
      if (total >= 2) {
        const groupSize = total >= 4 ? Math.max(1, Math.floor(total * 0.27)) : 1;
        const topSlice = sortedByScore.slice(0, groupSize);
        const bottomSlice = sortedByScore.slice(-groupSize);
        const topRate =
          topSlice.reduce((s, r) => s + (r.is_correct ? 1 : 0), 0) /
          topSlice.length;
        const bottomRate =
          bottomSlice.reduce((s, r) => s + (r.is_correct ? 1 : 0), 0) /
          bottomSlice.length;
        discriminationIndex = Math.max(
          -1,
          Math.min(1, Math.round((topRate - bottomRate) * 10000) / 10000),
        );
      }

      const avgTime = totalTime / total;
      const errorRate = Math.round((incorrectCount / total) * 10000) / 10000;
      const skipRate = Math.round((skipCount / total) * 10000) / 10000;
      const normTime = Math.round(normalizeAvgTime(avgTime) * 10000) / 10000;

      result.set(qId, {
        question_id: qId,
        declared_difficulty: qRows[0].declared_difficulty,
        error_rate: errorRate,
        normalized_time: normTime,
        skip_rate: skipRate,
        discrimination_index: discriminationIndex,
        avg_time_seconds: Math.round(avgTime * 10) / 10,
        attempt_count: total,
      });
    }

    return result;
  }

  /**
   * Computes empirical psychometric features from released attempts, requests
   * predictions from the Python Random Forest microservice (with TypeScript fallback),
   * and persists `ai_predicted_difficulty` & `ai_confidence` to PostgreSQL.
   */
  async recalibrateQuestions(
    questionIds?: string[],
    manager?: EntityManager,
  ): Promise<{
    updated: number;
    drift_count: number;
    evaluated_questions: number;
    source: 'python-ml' | 'fallback';
    feature_importances: Record<string, number>;
  }> {
    const questionRepository = manager
      ? manager.getRepository(Question)
      : this.questionRepo;

    const telemetryMap = await this.computeReleasedQuestionTelemetry(
      questionIds,
      manager,
    );
    const telemetryList = Array.from(telemetryMap.values());

    if (telemetryList.length === 0) {
      return {
        updated: 0,
        drift_count: 0,
        evaluated_questions: 0,
        source: 'fallback',
        feature_importances: getFallbackModelMetrics().feature_importances,
      };
    }

    const mlResponse = await this.callFastApiPost<
      { questions: ComputedQuestionTelemetry[] },
      FastApiPredictResponse
    >('/ai/predict-difficulty', {
      questions: telemetryList,
    });

    const source: 'python-ml' | 'fallback' = mlResponse
      ? 'python-ml'
      : 'fallback';
    const featureImportances =
      mlResponse?.feature_importances ??
      getFallbackModelMetrics().feature_importances;

    const predictionsMap = new Map<string, FastApiPredictionItem>(
      (mlResponse?.predictions ?? []).map((p) => [p.question_id, p]),
    );

    let updated = 0;
    let driftCount = 0;

    for (const item of telemetryList) {
      const mlPred = predictionsMap.get(item.question_id);
      let predictedDifficulty: Difficulty;
      let confidence: number;

      if (mlPred) {
        predictedDifficulty = mlPred.ai_predicted_difficulty;
        confidence = mlPred.ai_confidence;
      } else {
        const localPred = predictDifficulty([
          item.error_rate,
          item.normalized_time,
          item.skip_rate,
          item.discrimination_index,
        ]);
        predictedDifficulty = localPred.predicted_difficulty;
        confidence = localPred.confidence;
      }

      if (predictedDifficulty !== item.declared_difficulty) {
        driftCount += 1;
      }

      await questionRepository.update(
        { question_id: item.question_id },
        {
          ai_predicted_difficulty: predictedDifficulty,
          ai_confidence: confidence,
        },
      );
      updated += 1;
    }

    return {
      updated,
      drift_count: driftCount,
      evaluated_questions: telemetryList.length,
      source,
      feature_importances: featureImportances,
    };
  }

  async recalibrateForUser(user?: User) {
    if (user?.role === UserRole.INSTRUCTOR) {
      const assignedIds = (user.assignedCategories ?? []).map(
        (c) => c.category_id,
      );
      if (assignedIds.length === 0) {
        return {
          updated: 0,
          drift_count: 0,
          evaluated_questions: 0,
          source: 'fallback' as const,
          feature_importances: getFallbackModelMetrics().feature_importances,
        };
      }
      const questions = await this.questionRepo.find({
        where: { category_id: In(assignedIds) },
        select: ['question_id'],
      });
      if (questions.length === 0) {
        return {
          updated: 0,
          drift_count: 0,
          evaluated_questions: 0,
          source: 'fallback' as const,
          feature_importances: getFallbackModelMetrics().feature_importances,
        };
      }
      return this.recalibrateQuestions(questions.map((q) => q.question_id));
    }
    return this.recalibrateQuestions();
  }

  async getModelMetrics(): Promise<AiModelMetricsResponse> {
    const mlMetrics = await this.callFastApiGet<
      Omit<AiModelMetricsResponse, 'source'>
    >('/ai/model-metrics');

    if (mlMetrics) {
      return {
        ...mlMetrics,
        source: 'python-ml',
      };
    }

    return getFallbackModelMetrics();
  }

  /**
   * Returns all questions with AI predictions and empirical telemetry computed
   * strictly from released attempts, highlighting declared vs AI drift.
   */
  async getDifficultyDriftReport(user?: User) {
    let assignedIds: string[] | null = null;
    if (user?.role === UserRole.INSTRUCTOR) {
      assignedIds = (user.assignedCategories ?? []).map((c) => c.category_id);
      if (assignedIds.length === 0) {
        return {
          total_questions: 0,
          evaluated_questions: 0,
          drift_count: 0,
          items: [],
        };
      }
    }

    const questions = await this.questionRepo.find({
      where: assignedIds ? { category_id: In(assignedIds) } : undefined,
      relations: ['category'],
      order: { question_text: 'ASC' },
    });

    const telemetryMap = await this.computeReleasedQuestionTelemetry(
      questions.length > 0 ? questions.map((q) => q.question_id) : undefined,
    );

    const items = questions.map((q) => {
      const stats = telemetryMap.get(q.question_id);
      const hasDrift =
        q.ai_predicted_difficulty !== null &&
        q.ai_predicted_difficulty !== q.declared_difficulty;

      return {
        question_id: q.question_id,
        question_text: q.question_text,
        category_id: q.category_id,
        category_name: q.category?.name ?? 'Uncategorized',
        declared_difficulty: q.declared_difficulty,
        ai_predicted_difficulty: q.ai_predicted_difficulty,
        ai_confidence: q.ai_confidence,
        has_drift: hasDrift,
        sample_count: stats?.attempt_count ?? 0,
        error_rate: stats ? Math.round(stats.error_rate * 1000) / 1000 : 0,
        skip_rate: stats ? Math.round(stats.skip_rate * 1000) / 1000 : 0,
        avg_time_seconds: stats?.avg_time_seconds ?? 0,
        discrimination_index: stats?.discrimination_index ?? null,
      };
    });

    const drifted = items.filter((i) => i.has_drift);

    return {
      total_questions: items.length,
      evaluated_questions: items.filter((i) => i.ai_predicted_difficulty !== null)
        .length,
      drift_count: drifted.length,
      items: items.sort((a, b) => Number(b.has_drift) - Number(a.has_drift)),
    };
  }

  /**
   * Computes per-category mastery & weak question pools from released proctored
   * attempts, delegates prioritization to Python FastAPI `/ai/recommend`, and
   * falls back cleanly to deterministic TypeScript scoring when offline.
   */
  async getStudentRecommendations(studentId: string) {
    const categories = await this.categoryRepo.find({
      order: { name: 'ASC' },
    });

    const catStatsRows = await this.answerRepo
      .createQueryBuilder('aa')
      .innerJoin('aa.attempt', 'attempt')
      .innerJoin('attempt.quiz', 'quiz')
      .innerJoin('aa.question', 'question')
      .select('question.category_id', 'category_id')
      .addSelect('COUNT(*)', 'total_answered')
      .addSelect(
        'SUM(CASE WHEN aa.is_correct = true THEN 1 ELSE 0 END)',
        'correct_count',
      )
      .addSelect('AVG(aa.time_spent_seconds)', 'avg_time')
      .where('attempt.student_id = :studentId', { studentId })
      .andWhere('attempt.status != :inProgress', {
        inProgress: AttemptStatus.IN_PROGRESS,
      })
      .andWhere('attempt.status != :invalidated', {
        invalidated: AttemptStatus.INVALIDATED,
      })
      .andWhere('attempt.is_result_released = :released', { released: true })
      .andWhere('quiz.mode != :practiceMode', {
        practiceMode: QuizMode.PRACTICE,
      })
      .groupBy('question.category_id')
      .getRawMany<{
        category_id: string;
        total_answered: string;
        correct_count: string;
        avg_time: string;
      }>();

    // Collect student's missed questions plus full category question pools
    const [missedRows, allBankQuestions] = await Promise.all([
      this.answerRepo
        .createQueryBuilder('aa')
        .innerJoin('aa.attempt', 'attempt')
        .innerJoin('aa.question', 'question')
        .select('aa.question_id', 'question_id')
        .addSelect('question.category_id', 'category_id')
        .where('attempt.student_id = :studentId', { studentId })
        .andWhere('attempt.is_result_released = :released', { released: true })
        .andWhere('attempt.status != :invalidated', {
          invalidated: AttemptStatus.INVALIDATED,
        })
        .andWhere('aa.is_correct = false')
        .getRawMany<{ question_id: string; category_id: string }>(),
      this.questionRepo.find({
        select: ['question_id', 'category_id'],
      }),
    ]);

    const weakPoolByCategory = new Map<string, string[]>();
    for (const row of missedRows) {
      const arr = weakPoolByCategory.get(row.category_id) ?? [];
      if (!arr.includes(row.question_id)) arr.push(row.question_id);
      weakPoolByCategory.set(row.category_id, arr);
    }
    for (const q of allBankQuestions) {
      const arr = weakPoolByCategory.get(q.category_id) ?? [];
      if (!arr.includes(q.question_id)) arr.push(q.question_id);
      weakPoolByCategory.set(q.category_id, arr);
    }

    const statMap = new Map<
      string,
      { total: number; correct: number; accuracy: number; avgTime: number }
    >();
    for (const row of catStatsRows) {
      const total = Number(row.total_answered);
      const correct = Number(row.correct_count);
      const accuracy =
        total > 0 ? Math.round((correct / total) * 10000) / 100 : 0;
      const avgTime = Math.round(Number(row.avg_time ?? 0) * 10) / 10;
      statMap.set(row.category_id, { total, correct, accuracy, avgTime });
    }

    const categoryMastery = categories.map((cat) => {
      const stat = statMap.get(cat.category_id);
      return {
        category_id: cat.category_id,
        category_name: cat.name,
        icon: cat.icon,
        total_answered: stat?.total ?? 0,
        correct_count: stat?.correct ?? 0,
        accuracy_percentage: stat ? stat.accuracy : null,
        is_weak: stat ? stat.accuracy < 75 : false,
      };
    });

    const weakCategories = categoryMastery
      .filter((c) => c.accuracy_percentage !== null && c.accuracy_percentage < 75)
      .sort(
        (a, b) =>
          (a.accuracy_percentage ?? 0) - (b.accuracy_percentage ?? 0),
      );

    const nowMs = Date.now();
    const publishedQuizzes = (
      await this.quizRepo.find({
        where: { is_published: true },
        relations: ['category'],
        order: { created_at: 'DESC' },
      })
    ).filter((q) => !q.deadline_at || new Date(q.deadline_at).getTime() > nowMs);

    const attemptedQuizIds = new Set(
      (
        await this.attemptRepo.find({
          where: { student_id: studentId },
          select: ['quiz_id'],
        })
      ).map((a) => a.quiz_id),
    );

    const mlRecommend = await this.callFastApiPost<
      Record<string, unknown>,
      FastApiRecommendResponse
    >('/ai/recommend', {
      student_id: studentId,
      category_stats: categories.map((cat) => {
        const stat = statMap.get(cat.category_id);
        return {
          category_id: cat.category_id,
          category_name: cat.name,
          accuracy: stat ? stat.accuracy : null,
          avg_time: stat?.avgTime ?? 0,
          attempts_count: stat?.total ?? 0,
          weak_question_ids: weakPoolByCategory.get(cat.category_id) ?? [],
        };
      }),
      available_quizzes: publishedQuizzes.map((q) => ({
        quiz_id: q.quiz_id,
        title: q.title,
        description: q.description,
        category_id: q.category_id,
        category_name: q.category?.name ?? 'General',
        mode: q.mode,
        duration_minutes: q.duration_minutes,
        total_questions: q.total_questions,
        passing_score: q.passing_score,
        deadline_at: q.deadline_at ? new Date(q.deadline_at).toISOString() : null,
        attempted: attemptedQuizIds.has(q.quiz_id),
      })),
    });

    if (mlRecommend) {
      const recommendations = mlRecommend.ranked_quizzes.map((q) => ({
        quiz_id: q.quiz_id,
        title: q.title,
        description: q.description,
        mode: q.mode,
        duration_minutes: q.duration_minutes,
        total_questions: q.total_questions,
        passing_score: q.passing_score,
        deadline_at: q.deadline_at ? new Date(q.deadline_at) : null,
        category_id: q.category_id,
        category_name: q.category_name,
        category_accuracy: q.category_accuracy,
        priority_score: q.priority_score,
        reason: q.recommendation_reason,
      }));

      // If student has no weak attempted categories yet and ML returned empty quiz list, include starter quizzes
      if (recommendations.length === 0) {
        for (const quiz of publishedQuizzes) {
          if (!attemptedQuizIds.has(quiz.quiz_id) && recommendations.length < 6) {
            recommendations.push({
              quiz_id: quiz.quiz_id,
              title: quiz.title,
              description: quiz.description,
              mode: quiz.mode,
              duration_minutes: quiz.duration_minutes,
              total_questions: quiz.total_questions,
              passing_score: quiz.passing_score,
              deadline_at: quiz.deadline_at ?? null,
              category_id: quiz.category_id,
              category_name: quiz.category?.name ?? 'General',
              category_accuracy: null,
              priority_score: quiz.mode === QuizMode.PRACTICE ? 50 : 30,
              reason: 'Recommended starter quiz to establish your topic baseline',
            });
          }
        }
      }

      return {
        mastery_threshold: 75,
        category_mastery: categoryMastery,
        weak_categories: weakCategories,
        weak_topic_insights: mlRecommend.weak_topic_insights,
        recommendations: recommendations.slice(0, 6),
        recommended_question_ids: mlRecommend.recommended_question_ids,
        source: 'python-ml' as const,
      };
    }

    // Mathematical TypeScript fallback when Python microservice is offline
    const fallbackInsights: WeakTopicInsight[] = categories.map((cat) => {
      const stat = statMap.get(cat.category_id);
      const hasAttempts = Boolean(stat && stat.total > 0);
      const acc = hasAttempts ? stat!.accuracy : null;
      const avgTime = stat?.avgTime ?? 0;
      const timePenalty = Math.min(15, (avgTime / 90) * 12);

      let status: WeakTopicInsight['status'] = 'NEEDS_PRACTICE';
      let priority = 32;
      let reason = `Needs Practice: No graded baseline in ${cat.name} yet — take a starter sprint to calibrate mastery.`;

      if (acc !== null && acc < 55) {
        status = 'CRITICAL';
        priority = Math.round(((75 - acc) * 1.2 + timePenalty + 15) * 10) / 10;
        reason = `Critical Focus: ${acc.toFixed(1)}% accuracy (${stat!.total} graded items) — prioritize foundational drills.`;
      } else if (acc !== null && acc < 75) {
        status = 'NEEDS_PRACTICE';
        priority = Math.round(((75 - acc) * 1.1 + timePenalty + 8) * 10) / 10;
        reason = `Needs Practice: Mastery at ${acc.toFixed(1)}% (below 75% benchmark).`;
      } else if (acc !== null) {
        status = 'MASTERED';
        priority = Math.round(Math.max(2, 20 - (acc - 75) * 0.5) * 10) / 10;
        reason = `Mastered: Strong ${acc.toFixed(1)}% accuracy meeting the 75% benchmark.`;
      }

      return {
        category_id: cat.category_id,
        category_name: cat.name,
        accuracy: acc,
        avg_time: avgTime,
        attempts_count: stat?.total ?? 0,
        status,
        priority_score: priority,
        recommendation_reason: reason,
        weak_question_ids: weakPoolByCategory.get(cat.category_id) ?? [],
      };
    });

    fallbackInsights.sort((a, b) => {
      const rank = (s: WeakTopicInsight['status']) =>
        s === 'CRITICAL' ? 0 : s === 'NEEDS_PRACTICE' ? 1 : 2;
      return rank(a.status) - rank(b.status) || b.priority_score - a.priority_score;
    });

    const weakCategoryMap = new Map(
      weakCategories.map((w, idx) => [w.category_id, { ...w, rank: idx }]),
    );

    const recommendations: Array<{
      quiz_id: string;
      title: string;
      description: string;
      mode: QuizMode;
      duration_minutes: number;
      total_questions: number;
      passing_score: number;
      deadline_at: Date | null;
      category_id: string;
      category_name: string;
      category_accuracy: number | null;
      priority_score: number;
      reason: string;
    }> = [];

    for (const quiz of publishedQuizzes) {
      const weak = weakCategoryMap.get(quiz.category_id);
      if (weak) {
        const modeBonus = quiz.mode === QuizMode.PRACTICE ? 15 : 0;
        const gap = 75 - (weak.accuracy_percentage ?? 0);
        recommendations.push({
          quiz_id: quiz.quiz_id,
          title: quiz.title,
          description: quiz.description,
          mode: quiz.mode,
          duration_minutes: quiz.duration_minutes,
          total_questions: quiz.total_questions,
          passing_score: quiz.passing_score,
          deadline_at: quiz.deadline_at ?? null,
          category_id: quiz.category_id,
          category_name: quiz.category?.name ?? weak.category_name,
          category_accuracy: weak.accuracy_percentage,
          priority_score: Math.round((gap + modeBonus) * 10) / 10,
          reason: `Mastery at ${weak.accuracy_percentage?.toFixed(1)}% in ${weak.category_name} (below 75% target)`,
        });
      }
    }

    if (recommendations.length === 0) {
      for (const quiz of publishedQuizzes) {
        if (!attemptedQuizIds.has(quiz.quiz_id)) {
          recommendations.push({
            quiz_id: quiz.quiz_id,
            title: quiz.title,
            description: quiz.description,
            mode: quiz.mode,
            duration_minutes: quiz.duration_minutes,
            total_questions: quiz.total_questions,
            passing_score: quiz.passing_score,
            deadline_at: quiz.deadline_at ?? null,
            category_id: quiz.category_id,
            category_name: quiz.category?.name ?? 'General',
            category_accuracy: null,
            priority_score: quiz.mode === QuizMode.PRACTICE ? 50 : 30,
            reason: 'Recommended starter quiz to establish your topic baseline',
          });
        }
      }
    }

    recommendations.sort((a, b) => b.priority_score - a.priority_score);

    const recommendedQuestionIds: string[] = [];
    const seen = new Set<string>();
    const activeBuckets = fallbackInsights
      .filter((i) => i.weak_question_ids.length > 0 && i.status !== 'MASTERED')
      .map((i) => i.weak_question_ids);
    const buckets =
      activeBuckets.length > 0
        ? activeBuckets
        : fallbackInsights
            .filter((i) => i.weak_question_ids.length > 0)
            .map((i) => i.weak_question_ids);

    for (let cursor = 0; recommendedQuestionIds.length < 15; cursor++) {
      let addedAny = false;
      for (const bucket of buckets) {
        if (cursor < bucket.length) {
          addedAny = true;
          if (!seen.has(bucket[cursor])) {
            seen.add(bucket[cursor]);
            recommendedQuestionIds.push(bucket[cursor]);
          }
        }
      }
      if (!addedAny) break;
    }

    return {
      mastery_threshold: 75,
      category_mastery: categoryMastery,
      weak_categories: weakCategories,
      weak_topic_insights: fallbackInsights,
      recommendations: recommendations.slice(0, 6),
      recommended_question_ids: recommendedQuestionIds,
      source: 'fallback' as const,
    };
  }
}
