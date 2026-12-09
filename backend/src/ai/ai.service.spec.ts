import axios from 'axios';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { Difficulty, QuizMode, UserRole } from '../common/enums';
import { QuestionsService } from '../questions/questions.service';
import { User } from '../entities/user.entity';
import { AiService } from './ai.service';

describe('AiService FastAPI Integration & Calibration Fallback', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function createAnswerQueryBuilder(rows: unknown[]) {
    const qb = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue(rows),
    };
    return qb;
  }

  it('calls FastAPI /ai/predict-difficulty with 4 features including discrimination_index and saves predictions', async () => {
    const telemetryRows = [
      {
        question_id: 'q-1',
        declared_difficulty: Difficulty.EASY,
        is_correct: true,
        selected_option_id: 'o-1',
        time_spent_seconds: 15,
        attempt_percentage: 95,
      },
      {
        question_id: 'q-1',
        declared_difficulty: Difficulty.EASY,
        is_correct: false,
        selected_option_id: 'o-2',
        time_spent_seconds: 65,
        attempt_percentage: 40,
      },
      {
        question_id: 'q-1',
        declared_difficulty: Difficulty.EASY,
        is_correct: false,
        selected_option_id: null,
        time_spent_seconds: 80,
        attempt_percentage: 30,
      },
      {
        question_id: 'q-1',
        declared_difficulty: Difficulty.EASY,
        is_correct: false,
        selected_option_id: 'o-2',
        time_spent_seconds: 70,
        attempt_percentage: 20,
      },
    ];

    const qb = createAnswerQueryBuilder(telemetryRows);
    const answerRepo = { createQueryBuilder: jest.fn().mockReturnValue(qb) };
    const questionRepo = { update: jest.fn().mockResolvedValue({}) };

    const axiosPostSpy = jest.spyOn(axios, 'post').mockResolvedValueOnce({
      data: {
        predictions: [
          {
            question_id: 'q-1',
            ai_predicted_difficulty: Difficulty.HARD,
            ai_confidence: 0.94,
            is_drift: true,
          },
        ],
        feature_importances: {
          error_rate: 0.5,
          normalized_time: 0.22,
          skip_rate: 0.21,
          discrimination_index: 0.07,
        },
      },
    });

    const service = new AiService(
      questionRepo as never,
      answerRepo as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const res = await service.recalibrateQuestions(['q-1']);

    expect(axiosPostSpy).toHaveBeenCalledTimes(1);
    const sentPayload = axiosPostSpy.mock.calls[0][1] as {
      questions: Array<{ discrimination_index: number; error_rate: number }>;
    };
    expect(sentPayload.questions[0].error_rate).toBe(0.75);
    expect(sentPayload.questions[0].discrimination_index).toBe(1);
    expect(qb.andWhere).toHaveBeenCalledWith(
      'attempt.is_result_released = :released',
      { released: true },
    );
    expect(questionRepo.update).toHaveBeenCalledWith(
      { question_id: 'q-1' },
      { ai_predicted_difficulty: Difficulty.HARD, ai_confidence: 0.94 },
    );
    expect(res.source).toBe('python-ml');
    expect(res.drift_count).toBe(1);
    expect(res.updated).toBe(1);
  });

  it('falls back cleanly to local classifier & metrics when Python FastAPI service is offline', async () => {
    const qb = createAnswerQueryBuilder([
      {
        question_id: 'q-2',
        declared_difficulty: Difficulty.EASY,
        is_correct: false,
        selected_option_id: null,
        time_spent_seconds: 85,
        attempt_percentage: 25,
      },
    ]);
    const answerRepo = { createQueryBuilder: jest.fn().mockReturnValue(qb) };
    const questionRepo = { update: jest.fn().mockResolvedValue({}) };

    jest.spyOn(axios, 'post').mockRejectedValue(new Error('ECONNREFUSED'));
    jest.spyOn(axios, 'get').mockRejectedValue(new Error('ECONNREFUSED'));

    const service = new AiService(
      questionRepo as never,
      answerRepo as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const recRes = await service.recalibrateQuestions(['q-2']);
    expect(recRes.source).toBe('fallback');
    expect(recRes.updated).toBe(1);
    expect(questionRepo.update).toHaveBeenCalledWith(
      { question_id: 'q-2' },
      { ai_predicted_difficulty: Difficulty.HARD, ai_confidence: expect.any(Number) },
    );

    const metrics = await service.getModelMetrics();
    expect(metrics.source).toBe('fallback');
    expect(metrics.confusion_matrix).toHaveLength(3);
    expect(metrics.accuracy).toBeGreaterThan(0.8);
  });

  it('delegates recommendations to FastAPI /ai/recommend and builds prioritized weak question IDs', async () => {
    const categories = [
      { category_id: 'cat-1', name: 'Algorithms', icon: 'cpu' },
    ];
    const catStatsQb = createAnswerQueryBuilder([
      {
        category_id: 'cat-1',
        total_answered: '4',
        correct_count: '1',
        avg_time: '55',
      },
    ]);
    const missedQb = createAnswerQueryBuilder([
      { question_id: 'q-weak-1', category_id: 'cat-1' },
    ]);

    const answerRepo = {
      createQueryBuilder: jest
        .fn()
        .mockReturnValueOnce(catStatsQb)
        .mockReturnValueOnce(missedQb),
    };
    const categoryRepo = { find: jest.fn().mockResolvedValue(categories) };
    const questionRepo = {
      find: jest.fn().mockResolvedValue([
        { question_id: 'q-weak-1', category_id: 'cat-1' },
        { question_id: 'q-bank-2', category_id: 'cat-1' },
      ]),
    };
    const quizRepo = {
      find: jest.fn().mockResolvedValue([
        {
          quiz_id: 'quiz-1',
          title: 'Algo Practice',
          description: 'Drill',
          category_id: 'cat-1',
          category: { name: 'Algorithms' },
          mode: QuizMode.PRACTICE,
          duration_minutes: 10,
          total_questions: 5,
          passing_score: 60,
          is_published: true,
          deadline_at: null,
        },
      ]),
    };
    const attemptRepo = { find: jest.fn().mockResolvedValue([]) };

    jest.spyOn(axios, 'post').mockResolvedValueOnce({
      data: {
        student_id: 'stu-1',
        weak_topic_insights: [
          {
            category_id: 'cat-1',
            category_name: 'Algorithms',
            accuracy: 25,
            avg_time: 55,
            attempts_count: 4,
            status: 'CRITICAL',
            priority_score: 82.3,
            recommendation_reason: 'Critical Focus',
            weak_question_ids: ['q-weak-1', 'q-bank-2'],
          },
        ],
        ranked_quizzes: [
          {
            quiz_id: 'quiz-1',
            title: 'Algo Practice',
            description: 'Drill',
            category_id: 'cat-1',
            category_name: 'Algorithms',
            mode: QuizMode.PRACTICE,
            duration_minutes: 10,
            total_questions: 5,
            passing_score: 60,
            deadline_at: null,
            category_accuracy: 25,
            priority_score: 107.3,
            recommendation_reason: 'Critical Focus',
          },
        ],
        recommended_question_ids: ['q-weak-1', 'q-bank-2'],
      },
    });

    const service = new AiService(
      questionRepo as never,
      answerRepo as never,
      attemptRepo as never,
      quizRepo as never,
      categoryRepo as never,
    );

    const result = await service.getStudentRecommendations('stu-1');
    expect(result.source).toBe('python-ml');
    expect(result.weak_topic_insights[0].status).toBe('CRITICAL');
    expect(result.recommended_question_ids).toEqual(['q-weak-1', 'q-bank-2']);
  });

  it('QuestionsService.acceptAiDifficulty checks course ownership and updates declared difficulty', async () => {
    const instructor: User = {
      user_id: 'inst-1',
      full_name: 'Instructor',
      email: 'inst@quizora.edu',
      password_hash: 'h',
      role: UserRole.INSTRUCTOR,
      created_at: new Date(),
      categories: [],
      quizzes: [],
      questions: [],
      attempts: [],
      audit_logs: [],
      assignedCategories: [{ category_id: 'cat-owned', name: 'Owned Course' }] as never,
    };

    const mockQuestion = {
      question_id: 'q-drift',
      category_id: 'cat-owned',
      declared_difficulty: Difficulty.EASY,
      ai_predicted_difficulty: Difficulty.HARD,
      options: [],
      category: { category_id: 'cat-owned', name: 'Owned Course' },
    };

    const questionRepo = {
      findOne: jest.fn().mockResolvedValue(mockQuestion),
      save: jest.fn().mockImplementation((q) => Promise.resolve(q)),
    };

    const svc = new QuestionsService(
      questionRepo as never,
      {} as never,
      {} as never,
    );

    const updated = await svc.acceptAiDifficulty('q-drift', instructor);
    expect(updated.declared_difficulty).toBe(Difficulty.HARD);

    // Blocks instructor from calibrating outside allotted courses
    const outsiderQuestion = {
      ...mockQuestion,
      category_id: 'cat-other',
    };
    questionRepo.findOne.mockResolvedValueOnce(outsiderQuestion);
    await expect(svc.acceptAiDifficulty('q-drift', instructor)).rejects.toThrow(
      ForbiddenException,
    );

    // Rejects when no AI prediction exists yet
    const uncalibratedQuestion = {
      ...mockQuestion,
      ai_predicted_difficulty: null,
    };
    questionRepo.findOne.mockResolvedValueOnce(uncalibratedQuestion);
    await expect(svc.acceptAiDifficulty('q-drift', instructor)).rejects.toThrow(
      BadRequestException,
    );
  });
});
