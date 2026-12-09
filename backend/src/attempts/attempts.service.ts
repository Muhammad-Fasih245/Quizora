import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AiService } from '../ai/ai.service';
import {
  AttemptStatus,
  AuditActionType,
  QuizMode,
  UserRole,
} from '../common/enums';
import { AttemptAnswer } from '../entities/attempt-answer.entity';
import { AuditLog } from '../entities/audit-log.entity';
import { Category } from '../entities/category.entity';
import { Question } from '../entities/question.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { Quiz } from '../entities/quiz.entity';
import { User } from '../entities/user.entity';
import { AdminReviewDto, InstructorReviewDto } from './dto/review-attempt.dto';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';

const SUBMISSION_GRACE_SECONDS = 10;
const VIOLATION_FLAG_THRESHOLD = 3;

const INTEGRITY_FLAGGED_STATUSES = new Set<AttemptStatus>([
  AttemptStatus.FLAGGED,
  AttemptStatus.FLAGGED_FOR_INSTRUCTOR,
  AttemptStatus.ESCALATED_TO_ADMIN,
  AttemptStatus.INVALIDATED,
]);

@Injectable()
export class AttemptsService {
  constructor(
    @InjectRepository(QuizAttempt)
    private readonly attemptRepo: Repository<QuizAttempt>,
    @InjectRepository(AttemptAnswer)
    private readonly answerRepo: Repository<AttemptAnswer>,
    @InjectRepository(Quiz)
    private readonly quizRepo: Repository<Quiz>,
    @InjectRepository(Question)
    private readonly questionRepo: Repository<Question>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    private readonly dataSource: DataSource,
    private readonly aiService: AiService,
  ) {}

  private isQuizDeadlinePassed(
    quiz: Quiz,
    nowMs = Date.now(),
    graceMs = 0,
  ): boolean {
    if (!quiz.deadline_at) return false;
    const deadlineMs = new Date(quiz.deadline_at).getTime();
    return Number.isFinite(deadlineMs) && nowMs > deadlineMs + graceMs;
  }

  private normalizeQuestionKey(text?: string | null): string {
    return (text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  private deduplicateQuestions(
    questions: Question[],
    limit: number,
  ): Question[] {
    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();
    const unique: Question[] = [];

    for (const q of questions) {
      if (!q || seenIds.has(q.question_id)) continue;
      const textKey = this.normalizeQuestionKey(q.question_text);
      if (textKey && seenTexts.has(textKey)) continue;

      seenIds.add(q.question_id);
      if (textKey) seenTexts.add(textKey);

      const seenOptionIds = new Set<string>();
      q.options = (q.options ?? []).filter((opt) => {
        if (seenOptionIds.has(opt.option_id)) return false;
        seenOptionIds.add(opt.option_id);
        return true;
      });

      unique.push(q);
      if (unique.length >= limit) break;
    }

    return unique;
  }

  async startAttempt(quizId: string, user: User) {
    const quiz = await this.quizRepo.findOne({
      where: { quiz_id: quizId },
      relations: ['category'],
    });

    if (!quiz) {
      throw new NotFoundException(`Quiz ${quizId} not found`);
    }

    if (!quiz.is_published && user.role === UserRole.STUDENT) {
      throw new ForbiddenException('This quiz is not published yet.');
    }

    if (user.role === UserRole.STUDENT && this.isQuizDeadlinePassed(quiz)) {
      throw new ForbiddenException(
        `This ${quiz.mode === QuizMode.PROCTORED_EXAM ? 'proctored exam' : 'quiz'} closed on ${new Date(quiz.deadline_at!).toLocaleString()} because the deadline has passed.`,
      );
    }

    // Randomly draw distinct question IDs from the quiz category using PostgreSQL ORDER BY RANDOM(),
    // deduplicating by both question_id and normalized question_text so a quiz never repeats items.
    const candidateRows = await this.questionRepo
      .createQueryBuilder('q')
      .select('q.question_id', 'question_id')
      .addSelect('q.question_text', 'question_text')
      .where('q.category_id = :categoryId', { categoryId: quiz.category_id })
      .orderBy('RANDOM()')
      .limit(Math.max(quiz.total_questions * 3, quiz.total_questions + 10))
      .getRawMany<{ question_id: string; question_text?: string }>();

    if (candidateRows.length === 0) {
      throw new BadRequestException(
        'Cannot start quiz: no questions exist in this category yet.',
      );
    }

    const drawnIds: string[] = [];
    const seenRowIds = new Set<string>();
    const seenRowTexts = new Set<string>();
    for (const row of candidateRows) {
      if (!row?.question_id || seenRowIds.has(row.question_id)) continue;
      const textKey = this.normalizeQuestionKey(row.question_text);
      if (textKey && seenRowTexts.has(textKey)) continue;
      seenRowIds.add(row.question_id);
      if (textKey) seenRowTexts.add(textKey);
      drawnIds.push(row.question_id);
      if (drawnIds.length >= quiz.total_questions) break;
    }

    const questions = await this.questionRepo.find({
      where: { question_id: In(drawnIds) },
      relations: ['options'],
    });

    const questionMap = new Map(questions.map((q) => [q.question_id, q]));
    const orderedQuestions = this.deduplicateQuestions(
      drawnIds
        .map((id) => questionMap.get(id))
        .filter((q): q is Question => Boolean(q)),
      quiz.total_questions,
    );

    const totalMarks = orderedQuestions.reduce((sum, q) => sum + q.marks, 0);

    const savedAttempt = await this.dataSource.transaction(async (manager) => {
      const attempt = manager.create(QuizAttempt, {
        quiz_id: quiz.quiz_id,
        student_id: user.user_id,
        total_marks: totalMarks,
        score: 0,
        percentage: 0,
        passed: false,
        status: AttemptStatus.IN_PROGRESS,
        violation_count: 0,
      });

      const createdAttempt = await manager.save(QuizAttempt, attempt);

      const initialAnswers = orderedQuestions.map((q) =>
        manager.create(AttemptAnswer, {
          attempt_id: createdAttempt.attempt_id,
          question_id: q.question_id,
          selected_option_id: null,
          time_spent_seconds: 0,
          is_correct: false,
        }),
      );
      await manager.save(AttemptAnswer, initialAnswers);

      await manager.save(
        AuditLog,
        manager.create(AuditLog, {
          user_id: user.user_id,
          attempt_id: createdAttempt.attempt_id,
          action_type: AuditActionType.QUIZ_STARTED,
          metadata: {
            quiz_id: quiz.quiz_id,
            quiz_title: quiz.title,
            mode: quiz.mode,
            drawn_questions: orderedQuestions.length,
          },
        }),
      );

      return createdAttempt;
    });

    const sanitizedQuestions = orderedQuestions.map((q) => ({
      question_id: q.question_id,
      category_id: q.category_id,
      question_text: q.question_text,
      image_url: q.image_url,
      declared_difficulty: q.declared_difficulty,
      marks: q.marks,
      options: (q.options ?? []).map((opt) => ({
        option_id: opt.option_id,
        question_id: opt.question_id,
        option_text: opt.option_text,
      })),
    }));

    let remainingSeconds = quiz.duration_minutes * 60;
    if (quiz.deadline_at && !this.isQuizDeadlinePassed(quiz)) {
      const secondsUntilDeadline = Math.floor(
        (new Date(quiz.deadline_at).getTime() - Date.now()) / 1000,
      );
      remainingSeconds = Math.max(
        1,
        Math.min(remainingSeconds, secondsUntilDeadline),
      );
    }

    return {
      attempt: savedAttempt,
      quiz,
      remaining_seconds: remainingSeconds,
      questions: sanitizedQuestions,
    };
  }

  async startAdaptiveAttempt(user: User) {
    const recommendationData = (await this.aiService.getStudentRecommendations(
      user.user_id,
    )) as {
      recommended_question_ids?: string[];
      weak_categories?: Array<{ category_id: string }>;
    };

    const targetCount = 5;
    const prioritizedIds = Array.isArray(
      recommendationData?.recommended_question_ids,
    )
      ? recommendationData.recommended_question_ids.filter(Boolean)
      : [];

    const orderedQuestions: Question[] = [];
    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();

    if (prioritizedIds.length > 0) {
      const candidateQuestions = await this.questionRepo.find({
        where: { question_id: In(prioritizedIds) },
        relations: ['options', 'category'],
      });
      const map = new Map(candidateQuestions.map((q) => [q.question_id, q]));
      for (const id of prioritizedIds) {
        const q = map.get(id);
        if (!q || seenIds.has(q.question_id)) continue;
        const textKey = this.normalizeQuestionKey(q.question_text);
        if (textKey && seenTexts.has(textKey)) continue;
        orderedQuestions.push(q);
        seenIds.add(q.question_id);
        if (textKey) seenTexts.add(textKey);
        if (orderedQuestions.length >= targetCount) break;
      }
    }

    if (orderedQuestions.length < targetCount) {
      const remainingNeeded = targetCount - orderedQuestions.length;
      const randomQb = this.questionRepo
        .createQueryBuilder('q')
        .select('q.question_id', 'question_id')
        .addSelect('q.question_text', 'question_text');

      if (seenIds.size > 0) {
        randomQb.where('q.question_id NOT IN (:...seenIds)', {
          seenIds: Array.from(seenIds),
        });
      }

      const fallbackIds: string[] = [];
      const fallbackRows = await randomQb
        .orderBy('RANDOM()')
        .limit(Math.max(remainingNeeded * 3, 15))
        .getRawMany<{ question_id: string; question_text?: string }>();

      for (const r of fallbackRows) {
        if (!r?.question_id || seenIds.has(r.question_id)) continue;
        const textKey = this.normalizeQuestionKey(r.question_text);
        if (textKey && seenTexts.has(textKey)) continue;
        seenIds.add(r.question_id);
        if (textKey) seenTexts.add(textKey);
        fallbackIds.push(r.question_id);
        if (fallbackIds.length >= remainingNeeded) break;
      }

      if (fallbackIds.length > 0) {
        const extraQuestions = await this.questionRepo.find({
          where: { question_id: In(fallbackIds) },
          relations: ['options', 'category'],
        });
        const extraMap = new Map(
          extraQuestions.map((q) => [q.question_id, q]),
        );
        for (const id of fallbackIds) {
          const q = extraMap.get(id);
          if (q && !orderedQuestions.some((o) => o.question_id === q.question_id)) {
            orderedQuestions.push(q);
          }
        }
      }
    }

    if (orderedQuestions.length === 0) {
      throw new BadRequestException(
        'Cannot start AI adaptive quiz: no questions exist in the bank yet.',
      );
    }

    const primaryCategoryId =
      recommendationData?.weak_categories?.[0]?.category_id ??
      orderedQuestions[0].category_id;

    const totalMarks = orderedQuestions.reduce((sum, q) => sum + q.marks, 0);

    const { savedAttempt, hostQuiz } = await this.dataSource.transaction(
      async (manager) => {
        let sprintQuiz = await manager.findOne(Quiz, {
          where: {
            category_id: primaryCategoryId,
            title: 'AI Adaptive Weak-Topic Sprint',
          },
          relations: ['category'],
        });

        if (!sprintQuiz) {
          const adminUser = await manager.findOne(User, {
            where: { role: UserRole.ADMIN },
          });
          const hostInstructorId =
            adminUser?.user_id ??
            orderedQuestions[0].instructor_id ??
            user.user_id;

          const createdQuiz = manager.create(Quiz, {
            category_id: primaryCategoryId,
            instructor_id: hostInstructorId,
            title: 'AI Adaptive Weak-Topic Sprint',
            description:
              'Personalized 5-question practice sprint targeting your weakest AI-detected topic areas.',
            mode: QuizMode.PRACTICE,
            duration_minutes: 10,
            total_questions: orderedQuestions.length,
            passing_score: 60,
            is_published: false,
          });
          sprintQuiz = await manager.save(Quiz, createdQuiz);
          sprintQuiz.category =
            orderedQuestions.find((q) => q.category_id === primaryCategoryId)
              ?.category ?? orderedQuestions[0].category;
        }

        const attempt = manager.create(QuizAttempt, {
          quiz_id: sprintQuiz.quiz_id,
          student_id: user.user_id,
          total_marks: totalMarks,
          score: 0,
          percentage: 0,
          passed: false,
          status: AttemptStatus.IN_PROGRESS,
          violation_count: 0,
        });

        const createdAttempt = await manager.save(QuizAttempt, attempt);

        const initialAnswers = orderedQuestions.map((q) =>
          manager.create(AttemptAnswer, {
            attempt_id: createdAttempt.attempt_id,
            question_id: q.question_id,
            selected_option_id: null,
            time_spent_seconds: 0,
            is_correct: false,
          }),
        );
        await manager.save(AttemptAnswer, initialAnswers);

        await manager.save(
          AuditLog,
          manager.create(AuditLog, {
            user_id: user.user_id,
            attempt_id: createdAttempt.attempt_id,
            action_type: AuditActionType.QUIZ_STARTED,
            metadata: {
              adaptive: true,
              quiz_id: sprintQuiz.quiz_id,
              quiz_title: sprintQuiz.title,
              mode: sprintQuiz.mode,
              focus_category_id: primaryCategoryId,
              drawn_questions: orderedQuestions.length,
            },
          }),
        );

        return { savedAttempt: createdAttempt, hostQuiz: sprintQuiz };
      },
    );

    const sanitizedQuestions = orderedQuestions.map((q) => ({
      question_id: q.question_id,
      category_id: q.category_id,
      question_text: q.question_text,
      image_url: q.image_url,
      declared_difficulty: q.declared_difficulty,
      marks: q.marks,
      options: (q.options ?? []).map((opt) => ({
        option_id: opt.option_id,
        question_id: opt.question_id,
        option_text: opt.option_text,
      })),
    }));

    return {
      attempt: savedAttempt,
      quiz: hostQuiz,
      remaining_seconds: (hostQuiz.duration_minutes || 10) * 60,
      questions: sanitizedQuestions,
    };
  }

  async submitAttempt(attemptId: string, dto: SubmitAttemptDto, user: User) {
    const result = await this.dataSource.transaction(async (manager) => {
      const attempt = await manager.findOne(QuizAttempt, {
        where: { attempt_id: attemptId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!attempt) {
        throw new NotFoundException(`Attempt ${attemptId} not found`);
      }

      if (
        attempt.student_id !== user.user_id &&
        user.role !== UserRole.ADMIN
      ) {
        throw new ForbiddenException(
          'You cannot submit another student attempt.',
        );
      }

      if (attempt.submitted_at !== null) {
        throw new BadRequestException('This quiz attempt has already been submitted.');
      }

      const quiz = await manager.findOne(Quiz, {
        where: { quiz_id: attempt.quiz_id },
      });
      if (!quiz) {
        throw new NotFoundException('Associated quiz not found');
      }

      const now = new Date();
      const elapsedSeconds =
        (now.getTime() - new Date(attempt.started_at).getTime()) / 1000;
      const maxAllowedSeconds =
        quiz.duration_minutes * 60 + SUBMISSION_GRACE_SECONDS;

      if (elapsedSeconds > maxAllowedSeconds) {
        throw new BadRequestException(
          `Time limit exceeded (${quiz.duration_minutes}m + ${SUBMISSION_GRACE_SECONDS}s grace buffer). Elapsed: ${Math.round(elapsedSeconds)}s.`,
        );
      }

      if (
        user.role === UserRole.STUDENT &&
        this.isQuizDeadlinePassed(
          quiz,
          now.getTime(),
          SUBMISSION_GRACE_SECONDS * 1000,
        )
      ) {
        throw new ForbiddenException(
          'Submission rejected: the assessment deadline has passed.',
        );
      }

      const attemptAnswers = await manager.find(AttemptAnswer, {
        where: { attempt_id: attemptId },
        relations: ['question', 'question.options'],
      });

      const submittedMap = new Map(
        dto.answers.map((item) => [item.question_id, item]),
      );

      let score = 0;
      let totalMarks = 0;
      const questionIds: string[] = [];

      for (const answerRow of attemptAnswers) {
        const question = answerRow.question;
        questionIds.push(question.question_id);
        totalMarks += question.marks;

        const submitted = submittedMap.get(question.question_id);
        const selectedOptionId = submitted?.selected_option_id ?? null;
        const timeSpent = Math.max(0, submitted?.time_spent_seconds ?? 0);

        let isCorrect = false;
        if (selectedOptionId) {
          const validOption = (question.options ?? []).find(
            (opt) => opt.option_id === selectedOptionId,
          );
          if (!validOption) {
            throw new BadRequestException(
              `Option ${selectedOptionId} does not belong to question ${question.question_id}`,
            );
          }
          isCorrect = validOption.is_correct === true;
        }

        if (isCorrect) {
          score += question.marks;
        }

        answerRow.selected_option_id = selectedOptionId;
        answerRow.time_spent_seconds = timeSpent;
        answerRow.is_correct = isCorrect;
        await manager.save(AttemptAnswer, answerRow);
      }

      const percentage =
        totalMarks > 0
          ? Math.round((score / totalMarks) * 10000) / 100
          : 0;
      const passed = percentage >= quiz.passing_score;

      let finalStatus = AttemptStatus.SUBMITTED;
      let isResultReleased = true;
      const reachedViolations =
        attempt.violation_count >= VIOLATION_FLAG_THRESHOLD ||
        attempt.status === AttemptStatus.FLAGGED ||
        dto.autoSubmittedDueToViolation === true;

      if (reachedViolations) {
        finalStatus = AttemptStatus.FLAGGED_FOR_INSTRUCTOR;
        isResultReleased = false;
      } else if (
        dto.auto_submitted ||
        elapsedSeconds > quiz.duration_minutes * 60
      ) {
        finalStatus = AttemptStatus.AUTO_SUBMITTED;
      }

      attempt.submitted_at = now;
      attempt.score = Math.round(score * 100) / 100;
      attempt.total_marks = Math.round(totalMarks * 100) / 100;
      attempt.percentage = percentage;
      attempt.passed = passed;
      attempt.status = finalStatus;
      attempt.is_result_released = isResultReleased;

      const updatedAttempt = await manager.save(QuizAttempt, attempt);

      await manager.save(
        AuditLog,
        manager.create(AuditLog, {
          user_id: attempt.student_id,
          attempt_id: attempt.attempt_id,
          action_type: AuditActionType.QUIZ_SUBMITTED,
          metadata: {
            quiz_id: quiz.quiz_id,
            quiz_title: quiz.title,
            score: updatedAttempt.score,
            total_marks: updatedAttempt.total_marks,
            percentage: updatedAttempt.percentage,
            passed: updatedAttempt.passed,
            status: updatedAttempt.status,
            is_result_released: updatedAttempt.is_result_released,
            auto_submitted_due_to_violation: Boolean(
              dto.autoSubmittedDueToViolation,
            ),
            elapsed_seconds: Math.round(elapsedSeconds),
          },
        }),
      );

      if (reachedViolations) {
        await manager.save(
          AuditLog,
          manager.create(AuditLog, {
            user_id: attempt.student_id,
            attempt_id: attempt.attempt_id,
            action_type: AuditActionType.ATTEMPT_FLAGGED,
            metadata: {
              quiz_id: quiz.quiz_id,
              quiz_title: quiz.title,
              violation_count: attempt.violation_count,
              auto_submitted_due_to_violation: Boolean(
                dto.autoSubmittedDueToViolation,
              ),
              status: AttemptStatus.FLAGGED_FOR_INSTRUCTOR,
              is_result_released: false,
            },
          }),
        );
      }

      if (updatedAttempt.is_result_released) {
        await this.aiService.recalibrateQuestions(questionIds, manager);
      }

      return updatedAttempt;
    });

    return this.getAttemptDetail(result.attempt_id, user);
  }

  private maskAttemptForStudent(attempt: QuizAttempt) {
    if (attempt.is_result_released !== false) {
      return attempt;
    }
    return {
      ...attempt,
      score: null,
      percentage: null,
      passed: null,
      review_note: null,
    };
  }

  private async fetchAttemptLogsMap(
    attemptIds: string[],
  ): Promise<Map<string, AuditLog[]>> {
    const map = new Map<string, AuditLog[]>();
    if (attemptIds.length === 0) return map;

    const logs = await this.auditRepo.find({
      where: { attempt_id: In(attemptIds) },
      order: { created_at: 'ASC' },
    });

    for (const log of logs) {
      if (!log.attempt_id) continue;
      const list = map.get(log.attempt_id) ?? [];
      list.push(log);
      map.set(log.attempt_id, list);
    }
    return map;
  }

  async getMyAttempts(user: User) {
    const attempts = await this.attemptRepo.find({
      where: { student_id: user.user_id },
      relations: ['quiz', 'quiz.category'],
      order: { started_at: 'DESC' },
    });

    if (user.role === UserRole.STUDENT) {
      return attempts.map((a) => this.maskAttemptForStudent(a));
    }
    return attempts;
  }

  async getAttemptDetail(attemptId: string, user: User) {
    const attempt = await this.attemptRepo.findOne({
      where: { attempt_id: attemptId },
      relations: [
        'quiz',
        'quiz.category',
        'student',
        'answers',
        'answers.question',
        'answers.question.options',
      ],
    });

    if (!attempt) {
      throw new NotFoundException(`Attempt ${attemptId} not found`);
    }

    if (
      user.role === UserRole.STUDENT &&
      attempt.student_id !== user.user_id
    ) {
      throw new ForbiddenException('You can only inspect your own attempts.');
    }

    if (
      user.role === UserRole.INSTRUCTOR &&
      attempt.quiz?.instructor_id !== user.user_id
    ) {
      throw new ForbiddenException(
        'You can only inspect attempts for quizzes you own.',
      );
    }

    const isCompleted = attempt.submitted_at !== null;
    const isWithheld =
      user.role === UserRole.STUDENT && attempt.is_result_released === false;
    const showGrading = isCompleted && !isWithheld;

    const elapsed =
      (Date.now() - new Date(attempt.started_at).getTime()) / 1000;
    const remaining_seconds = Math.max(
      0,
      Math.floor((attempt.quiz?.duration_minutes ?? 15) * 60 - elapsed),
    );

    const proctoringLogs = isCompleted
      ? await this.auditRepo.find({
          where: { attempt_id: attemptId },
          order: { created_at: 'ASC' },
        })
      : [];

    return {
      attempt_id: attempt.attempt_id,
      quiz_id: attempt.quiz_id,
      student_id: attempt.student_id,
      started_at: attempt.started_at,
      submitted_at: attempt.submitted_at,
      score: isWithheld ? null : attempt.score,
      total_marks: attempt.total_marks,
      percentage: isWithheld ? null : attempt.percentage,
      passed: isWithheld ? null : attempt.passed,
      status: attempt.status,
      is_result_released: attempt.is_result_released,
      review_note: isWithheld ? null : attempt.review_note,
      reviewed_by: isWithheld ? null : attempt.reviewed_by,
      violation_count: attempt.violation_count,
      remaining_seconds,
      quiz: attempt.quiz,
      student: attempt.student
        ? {
            user_id: attempt.student.user_id,
            full_name: attempt.student.full_name,
            email: attempt.student.email,
          }
        : undefined,
      proctoring_logs: proctoringLogs,
      answers: (attempt.answers ?? []).map((ans) => ({
        answer_id: ans.answer_id,
        question_id: ans.question_id,
        selected_option_id: ans.selected_option_id,
        time_spent_seconds: ans.time_spent_seconds,
        is_correct: showGrading ? ans.is_correct : undefined,
        question: {
          question_id: ans.question.question_id,
          category_id: ans.question.category_id,
          question_text: ans.question.question_text,
          image_url: ans.question.image_url,
          declared_difficulty: ans.question.declared_difficulty,
          ai_predicted_difficulty: showGrading
            ? ans.question.ai_predicted_difficulty
            : undefined,
          marks: ans.question.marks,
          explanation: showGrading ? ans.question.explanation : undefined,
          options: (ans.question.options ?? []).map((opt) => ({
            option_id: opt.option_id,
            question_id: opt.question_id,
            option_text: opt.option_text,
            is_correct: showGrading ? opt.is_correct : undefined,
          })),
        },
      })),
    };
  }

  async getInstructorAttemptReview(attemptId: string, user: User) {
    const attempt = await this.attemptRepo.findOne({
      where: { attempt_id: attemptId },
      relations: [
        'quiz',
        'quiz.category',
        'quiz.instructor',
        'student',
        'answers',
        'answers.question',
        'answers.question.options',
      ],
    });

    if (!attempt) {
      throw new NotFoundException(`Attempt ${attemptId} not found`);
    }

    if (
      user.role !== UserRole.ADMIN &&
      attempt.quiz?.instructor_id !== user.user_id
    ) {
      throw new ForbiddenException(
        'You can only inspect student attempts for quizzes you own.',
      );
    }

    const proctoringLogs = await this.auditRepo.find({
      where: { attempt_id: attemptId },
      order: { created_at: 'ASC' },
    });

    return {
      attempt_id: attempt.attempt_id,
      quiz_id: attempt.quiz_id,
      score: attempt.score,
      total_marks: attempt.total_marks,
      percentage: attempt.percentage,
      passed: attempt.passed,
      status: attempt.status,
      is_result_released: attempt.is_result_released,
      review_note: attempt.review_note,
      reviewed_by: attempt.reviewed_by,
      violation_count: attempt.violation_count,
      started_at: attempt.started_at,
      submitted_at: attempt.submitted_at,
      quiz: attempt.quiz
        ? {
            quiz_id: attempt.quiz.quiz_id,
            title: attempt.quiz.title,
            mode: attempt.quiz.mode,
            passing_score: attempt.quiz.passing_score,
            category: attempt.quiz.category,
            instructor: attempt.quiz.instructor
              ? {
                  user_id: attempt.quiz.instructor.user_id,
                  full_name: attempt.quiz.instructor.full_name,
                }
              : undefined,
          }
        : undefined,
      student: attempt.student
        ? {
            user_id: attempt.student.user_id,
            full_name: attempt.student.full_name,
            email: attempt.student.email,
          }
        : undefined,
      proctoring_logs: proctoringLogs.map((log) => ({
        log_id: log.log_id,
        action_type: log.action_type,
        metadata: log.metadata,
        created_at: log.created_at,
      })),
      answers: (attempt.answers ?? []).map((ans) => {
        const options = ans.question?.options ?? [];
        const selectedOpt = options.find(
          (o) => o.option_id === ans.selected_option_id,
        );
        const correctOpt = options.find((o) => o.is_correct);

        return {
          answer_id: ans.answer_id,
          question_id: ans.question_id,
          question_text: ans.question?.question_text ?? '',
          image_url: ans.question?.image_url ?? null,
          declared_difficulty: ans.question?.declared_difficulty,
          marks: ans.question?.marks ?? 1,
          explanation: ans.question?.explanation ?? '',
          selected_option: selectedOpt
            ? {
                option_id: selectedOpt.option_id,
                option_text: selectedOpt.option_text,
              }
            : null,
          correct_option: correctOpt
            ? {
                option_id: correctOpt.option_id,
                option_text: correctOpt.option_text,
              }
            : null,
          all_options: options.map((o) => ({
            option_id: o.option_id,
            option_text: o.option_text,
            is_correct: o.is_correct,
          })),
          is_correct: ans.is_correct,
          time_spent_seconds: ans.time_spent_seconds,
        };
      }),
    };
  }

  async getAttemptForPdf(attemptId: string, user: User): Promise<QuizAttempt> {
    const attempt = await this.attemptRepo.findOne({
      where: { attempt_id: attemptId },
      relations: [
        'quiz',
        'quiz.category',
        'quiz.instructor',
        'student',
        'answers',
        'answers.question',
        'answers.question.options',
        'answers.selected_option',
        'audit_logs',
      ],
    });

    if (!attempt) {
      throw new NotFoundException(`Attempt ${attemptId} not found`);
    }

    if (
      user.role === UserRole.STUDENT &&
      attempt.student_id !== user.user_id
    ) {
      throw new ForbiddenException(
        'You can only download scorecards for your own attempts.',
      );
    }

    if (
      user.role === UserRole.INSTRUCTOR &&
      attempt.quiz?.instructor_id !== user.user_id
    ) {
      throw new ForbiddenException(
        'You can only download scorecards for quizzes you own.',
      );
    }

    if (
      user.role === UserRole.STUDENT &&
      attempt.is_result_released === false
    ) {
      throw new ForbiddenException('Result is withheld pending integrity review');
    }

    if (Array.isArray(attempt.answers)) {
      attempt.answers.sort((a, b) => a.answer_id.localeCompare(b.answer_id));
      for (const ans of attempt.answers) {
        if (Array.isArray(ans.question?.options)) {
          ans.question.options.sort((a, b) =>
            a.option_id.localeCompare(b.option_id),
          );
        }
      }
    }

    if (Array.isArray(attempt.audit_logs)) {
      attempt.audit_logs.sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
    }

    return attempt;
  }

  async getStudentAnalytics(studentId: string) {
    const attempts = await this.attemptRepo.find({
      where: { student_id: studentId },
      relations: ['quiz', 'quiz.category'],
      order: { started_at: 'ASC' },
    });

    const completed = attempts.filter((a) => a.submitted_at !== null);
    // Practice quizzes and unreleased integrity-hold attempts are excluded from overall student stats
    const gradedExams = completed.filter(
      (a) =>
        a.quiz?.mode !== QuizMode.PRACTICE && a.is_result_released !== false,
    );
    const passedCount = gradedExams.filter((a) => a.passed).length;
    const avgScore =
      gradedExams.length > 0
        ? Math.round(
            (gradedExams.reduce((s, a) => s + a.percentage, 0) /
              gradedExams.length) *
              10,
          ) / 10
        : 0;
    const bestScore =
      gradedExams.length > 0
        ? Math.max(...gradedExams.map((a) => a.percentage))
        : 0;
    const totalViolations = gradedExams.reduce(
      (s, a) => s + a.violation_count,
      0,
    );

    const scoreTrend = gradedExams.map((a, idx) => ({
      index: idx + 1,
      date: a.submitted_at
        ? new Date(a.submitted_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          })
        : `Attempt ${idx + 1}`,
      quiz_title: a.quiz?.title ?? 'Quiz',
      percentage: a.percentage,
      passing_score: a.quiz?.passing_score ?? 60,
      mode: a.quiz?.mode ?? QuizMode.PROCTORED_EXAM,
    }));

    const recommendations =
      await this.aiService.getStudentRecommendations(studentId);

    return {
      kpis: {
        total_attempts: gradedExams.length,
        passed_count: passedCount,
        pass_rate:
          gradedExams.length > 0
            ? Math.round((passedCount / gradedExams.length) * 1000) / 10
            : 0,
        average_score: avgScore,
        best_score: bestScore,
        total_violations: totalViolations,
      },
      score_trend: scoreTrend,
      category_mastery: recommendations.category_mastery,
      weak_categories: recommendations.weak_categories,
      weak_topic_insights: recommendations.weak_topic_insights ?? [],
      recommendations: recommendations.recommendations,
      recommended_question_ids: recommendations.recommended_question_ids ?? [],
      ai_source: recommendations.source ?? 'fallback',
      recent_attempts: [...completed]
        .reverse()
        .slice(0, 8)
        .map((a) => this.maskAttemptForStudent(a)),
    };
  }

  async getInstructorFlaggedAttempts(user: User) {
    const attempts = await this.attemptRepo
      .createQueryBuilder('attempt')
      .innerJoinAndSelect('attempt.quiz', 'quiz')
      .leftJoinAndSelect('quiz.category', 'category')
      .leftJoinAndSelect('attempt.student', 'student')
      .where('quiz.instructor_id = :instructorId', {
        instructorId: user.user_id,
      })
      .andWhere('attempt.status = :flaggedStatus', {
        flaggedStatus: AttemptStatus.FLAGGED_FOR_INSTRUCTOR,
      })
      .orderBy('attempt.submitted_at', 'DESC', 'NULLS LAST')
      .addOrderBy('attempt.started_at', 'DESC')
      .getMany();

    const logsMap = await this.fetchAttemptLogsMap(
      attempts.map((a) => a.attempt_id),
    );

    return attempts.map((a) => ({
      attempt_id: a.attempt_id,
      quiz_id: a.quiz_id,
      quiz_title: a.quiz?.title ?? 'Assessment',
      category: a.quiz?.category ?? null,
      mode: a.quiz?.mode ?? QuizMode.PROCTORED_EXAM,
      student: {
        user_id: a.student?.user_id ?? a.student_id,
        full_name: a.student?.full_name ?? 'Student',
        email: a.student?.email ?? '',
      },
      score: a.score,
      total_marks: a.total_marks,
      percentage: a.percentage,
      passed: a.passed,
      status: a.status,
      is_result_released: a.is_result_released,
      violation_count: a.violation_count,
      started_at: a.started_at,
      submitted_at: a.submitted_at,
      review_note: a.review_note,
      proctoring_logs: (logsMap.get(a.attempt_id) ?? []).map((log) => ({
        log_id: log.log_id,
        action_type: log.action_type,
        metadata: log.metadata,
        created_at: log.created_at,
      })),
    }));
  }

  async reviewInstructorAttempt(
    attemptId: string,
    dto: InstructorReviewDto,
    user: User,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const attempt = await manager.findOne(QuizAttempt, {
        where: { attempt_id: attemptId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!attempt) {
        throw new NotFoundException(`Attempt ${attemptId} not found`);
      }

      const quiz = await manager.findOne(Quiz, {
        where: { quiz_id: attempt.quiz_id },
      });
      if (!quiz || quiz.instructor_id !== user.user_id) {
        throw new ForbiddenException(
          'You can only review flagged attempts for quizzes you own.',
        );
      }

      if (attempt.status !== AttemptStatus.FLAGGED_FOR_INSTRUCTOR) {
        throw new BadRequestException(
          'This attempt is not pending instructor integrity review.',
        );
      }

      const cleanedNote = dto.note?.trim() || null;
      attempt.review_note = cleanedNote;
      attempt.reviewed_by = user.user_id;

      if (dto.action === 'APPROVE') {
        attempt.status = AttemptStatus.RELEASED;
        attempt.is_result_released = true;
      } else {
        attempt.status = AttemptStatus.ESCALATED_TO_ADMIN;
        attempt.is_result_released = false;
      }

      const saved = await manager.save(QuizAttempt, attempt);

      await manager.save(
        AuditLog,
        manager.create(AuditLog, {
          user_id: user.user_id,
          attempt_id: saved.attempt_id,
          action_type:
            dto.action === 'APPROVE'
              ? AuditActionType.INSTRUCTOR_APPROVED
              : AuditActionType.ESCALATED_TO_ADMIN,
          metadata: {
            quiz_id: quiz.quiz_id,
            quiz_title: quiz.title,
            student_id: saved.student_id,
            action: dto.action,
            note: cleanedNote,
            status: saved.status,
            is_result_released: saved.is_result_released,
          },
        }),
      );

      if (dto.action === 'APPROVE') {
        const answerRows = await manager.find(AttemptAnswer, {
          where: { attempt_id: saved.attempt_id },
          select: ['question_id'],
        });
        const questionIds = Array.from(
          new Set(answerRows.map((a) => a.question_id)),
        );
        if (questionIds.length > 0) {
          await this.aiService.recalibrateQuestions(questionIds, manager);
        }
      }

      return saved;
    });
  }

  async getAdminEscalatedAttempts() {
    const attempts = await this.attemptRepo
      .createQueryBuilder('attempt')
      .innerJoinAndSelect('attempt.quiz', 'quiz')
      .leftJoinAndSelect('quiz.category', 'category')
      .leftJoin('quiz.instructor', 'instructor')
      .addSelect(['instructor.user_id', 'instructor.full_name', 'instructor.email'])
      .leftJoin('attempt.reviewer', 'reviewer')
      .addSelect(['reviewer.user_id', 'reviewer.full_name', 'reviewer.email'])
      .leftJoinAndSelect('attempt.student', 'student')
      .where('attempt.status = :escalatedStatus', {
        escalatedStatus: AttemptStatus.ESCALATED_TO_ADMIN,
      })
      .orderBy('attempt.submitted_at', 'DESC', 'NULLS LAST')
      .addOrderBy('attempt.started_at', 'DESC')
      .getMany();

    const logsMap = await this.fetchAttemptLogsMap(
      attempts.map((a) => a.attempt_id),
    );

    return attempts.map((a) => ({
      attempt_id: a.attempt_id,
      quiz_id: a.quiz_id,
      quiz_title: a.quiz?.title ?? 'Assessment',
      category: a.quiz?.category ?? null,
      mode: a.quiz?.mode ?? QuizMode.PROCTORED_EXAM,
      instructor_name:
        a.reviewer?.full_name ?? a.quiz?.instructor?.full_name ?? 'Instructor',
      student: {
        user_id: a.student?.user_id ?? a.student_id,
        full_name: a.student?.full_name ?? 'Student',
        email: a.student?.email ?? '',
      },
      score: a.score,
      total_marks: a.total_marks,
      percentage: a.percentage,
      passed: a.passed,
      status: a.status,
      is_result_released: a.is_result_released,
      violation_count: a.violation_count,
      started_at: a.started_at,
      submitted_at: a.submitted_at,
      review_note: a.review_note,
      reviewed_by: a.reviewed_by,
      proctoring_logs: (logsMap.get(a.attempt_id) ?? []).map((log) => ({
        log_id: log.log_id,
        action_type: log.action_type,
        metadata: log.metadata,
        created_at: log.created_at,
      })),
    }));
  }

  async reviewAdminAttempt(
    attemptId: string,
    dto: AdminReviewDto,
    user: User,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const attempt = await manager.findOne(QuizAttempt, {
        where: { attempt_id: attemptId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!attempt) {
        throw new NotFoundException(`Attempt ${attemptId} not found`);
      }

      if (attempt.status !== AttemptStatus.ESCALATED_TO_ADMIN) {
        throw new BadRequestException(
          'This attempt is not currently escalated for admin review.',
        );
      }

      const quiz = await manager.findOne(Quiz, {
        where: { quiz_id: attempt.quiz_id },
      });

      const previousNote = attempt.review_note;
      const providedNote = dto.note !== undefined ? dto.note.trim() || null : null;
      attempt.review_note = providedNote;
      attempt.reviewed_by = user.user_id;

      if (dto.action === 'APPROVE') {
        attempt.status = AttemptStatus.RELEASED;
        attempt.is_result_released = true;
      } else {
        attempt.status = AttemptStatus.INVALIDATED;
        attempt.score = 0;
        attempt.percentage = 0;
        attempt.passed = false;
        attempt.is_result_released = true;
      }

      const saved = await manager.save(QuizAttempt, attempt);

      await manager.save(
        AuditLog,
        manager.create(AuditLog, {
          user_id: user.user_id,
          attempt_id: saved.attempt_id,
          action_type:
            dto.action === 'APPROVE'
              ? AuditActionType.ADMIN_APPROVED
              : AuditActionType.ADMIN_INVALIDATED,
          metadata: {
            quiz_id: attempt.quiz_id,
            quiz_title: quiz?.title ?? 'Assessment',
            student_id: saved.student_id,
            action: dto.action,
            note: providedNote,
            previous_instructor_note: previousNote,
            status: saved.status,
            is_result_released: saved.is_result_released,
          },
        }),
      );

      if (dto.action === 'APPROVE') {
        const answerRows = await manager.find(AttemptAnswer, {
          where: { attempt_id: saved.attempt_id },
          select: ['question_id'],
        });
        const questionIds = Array.from(
          new Set(answerRows.map((a) => a.question_id)),
        );
        if (questionIds.length > 0) {
          await this.aiService.recalibrateQuestions(questionIds, manager);
        }
      }

      return saved;
    });
  }

  async getInstructorAnalytics(user?: User) {
    const isInstructor = user?.role === UserRole.INSTRUCTOR;
    const [quizzes, attempts, categories] = await Promise.all([
      this.quizRepo.find({
        where: isInstructor ? { instructor_id: user.user_id } : undefined,
        relations: ['category'],
      }),
      isInstructor
        ? this.attemptRepo
            .createQueryBuilder('a')
            .innerJoinAndSelect('a.quiz', 'quiz')
            .leftJoinAndSelect('quiz.category', 'category')
            .leftJoinAndSelect('a.student', 'student')
            .where('quiz.instructor_id = :instructorId', {
              instructorId: user.user_id,
            })
            .orderBy('a.started_at', 'DESC')
            .getMany()
        : this.attemptRepo.find({
            relations: ['quiz', 'quiz.category', 'student'],
            order: { started_at: 'DESC' },
          }),
      isInstructor
        ? Promise.resolve(user?.assignedCategories ?? [])
        : this.categoryRepo.find({ order: { name: 'ASC' } }),
    ]);

    const completed = attempts.filter((a) => a.submitted_at !== null);
    const passedCount = completed.filter((a) => a.passed).length;
    const flaggedCount = completed.filter((a) =>
      INTEGRITY_FLAGGED_STATUSES.has(a.status),
    ).length;
    const avgScore =
      completed.length > 0
        ? Math.round(
            (completed.reduce((s, a) => s + a.percentage, 0) /
              completed.length) *
              10,
          ) / 10
        : 0;

    const distribution = [
      { range: '0-20%', count: 0 },
      { range: '21-40%', count: 0 },
      { range: '41-60%', count: 0 },
      { range: '61-80%', count: 0 },
      { range: '81-100%', count: 0 },
    ];
    for (const a of completed) {
      if (a.percentage <= 20) distribution[0].count++;
      else if (a.percentage <= 40) distribution[1].count++;
      else if (a.percentage <= 60) distribution[2].count++;
      else if (a.percentage <= 80) distribution[3].count++;
      else distribution[4].count++;
    }

    const passFailBreakdown = [
      { name: 'Passed', value: passedCount },
      { name: 'Failed', value: Math.max(0, completed.length - passedCount) },
    ];

    const quizPerformance = quizzes.map((q) => {
      const qAttempts = completed.filter((a) => a.quiz_id === q.quiz_id);
      const qPassed = qAttempts.filter((a) => a.passed).length;
      const qFlagged = qAttempts.filter((a) =>
        INTEGRITY_FLAGGED_STATUSES.has(a.status),
      ).length;
      const qAvg =
        qAttempts.length > 0
          ? Math.round(
              (qAttempts.reduce((s, a) => s + a.percentage, 0) /
                qAttempts.length) *
                10,
            ) / 10
          : 0;
      return {
        quiz_id: q.quiz_id,
        title: q.title,
        category_name: q.category?.name ?? 'General',
        mode: q.mode,
        is_published: q.is_published,
        attempts_count: qAttempts.length,
        average_score: qAvg,
        pass_rate:
          qAttempts.length > 0
            ? Math.round((qPassed / qAttempts.length) * 1000) / 10
            : 0,
        flagged_count: qFlagged,
      };
    });

    const categoryAvgScores = categories.map((cat) => {
      const catAttempts = completed.filter(
        (a) => a.quiz?.category_id === cat.category_id,
      );
      const catAvg =
        catAttempts.length > 0
          ? Math.round(
              (catAttempts.reduce((s, a) => s + a.percentage, 0) /
                catAttempts.length) *
                10,
            ) / 10
          : 0;
      return {
        category_name: cat.name,
        attempts: catAttempts.length,
        average_score: catAvg,
      };
    });

    return {
      kpis: {
        total_quizzes: quizzes.length,
        published_quizzes: quizzes.filter((q) => q.is_published).length,
        total_attempts: completed.length,
        average_score: avgScore,
        pass_rate:
          completed.length > 0
            ? Math.round((passedCount / completed.length) * 1000) / 10
            : 0,
        flagged_attempts: flaggedCount,
      },
      pass_fail_breakdown: passFailBreakdown,
      score_distribution: distribution,
      category_performance: categoryAvgScores,
      quiz_performance: quizPerformance,
      recent_attempts: completed.slice(0, 15).map((a) => ({
        attempt_id: a.attempt_id,
        student_name: a.student?.full_name ?? 'Student',
        student_email: a.student?.email ?? '',
        quiz_title: a.quiz?.title ?? 'Quiz',
        mode: a.quiz?.mode ?? 'PRACTICE',
        percentage: a.percentage,
        passed: a.passed,
        status: a.status,
        violation_count: a.violation_count,
        submitted_at: a.submitted_at,
      })),
    };
  }
}
