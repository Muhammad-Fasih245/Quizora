import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AiService } from '../ai/ai.service';
import {
  AttemptStatus,
  AuditActionType,
  QuizMode,
  UserRole,
} from '../common/enums';
import { AttemptAnswer } from '../entities/attempt-answer.entity';
import { AuditLog } from '../entities/audit-log.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { Quiz } from '../entities/quiz.entity';
import { User } from '../entities/user.entity';
import { AttemptsService } from './attempts.service';

describe('AttemptsService Transactional Grading & Time Validation', () => {
  const mockStudent: User = {
    user_id: '11111111-1111-1111-1111-111111111111',
    full_name: 'Test Student',
    email: 'student@quizora.edu',
    password_hash: 'hash',
    role: UserRole.STUDENT,
    created_at: new Date(),
    categories: [],
    quizzes: [],
    questions: [],
    attempts: [],
    audit_logs: [],
  };

  function createServiceWithMockManager(mockManager: Record<string, jest.Mock>) {
    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) => cb(mockManager)),
    } as unknown as DataSource;

    const aiService = {
      recalibrateQuestions: jest.fn().mockResolvedValue({ updated: 1 }),
      getStudentRecommendations: jest.fn(),
    } as unknown as AiService;

    const emptyRepo = {} as never;
    const service = new AttemptsService(
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      dataSource,
      aiService,
    );

    return { service, aiService };
  }

  it('rejects submissions exceeding duration + 10-second grace buffer', async () => {
    const startedAt = new Date(Date.now() - (10 * 60 + 25) * 1000); // 10m 25s ago for 10m quiz
    const mockAttempt = {
      attempt_id: 'att-1',
      quiz_id: 'quiz-1',
      student_id: mockStudent.user_id,
      started_at: startedAt,
      submitted_at: null,
      status: AttemptStatus.IN_PROGRESS,
      violation_count: 0,
    };
    const mockQuiz = {
      quiz_id: 'quiz-1',
      duration_minutes: 10,
      passing_score: 60,
      mode: QuizMode.PROCTORED_EXAM,
      title: 'Test Exam',
    };

    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(mockAttempt)
        .mockResolvedValueOnce(mockQuiz),
      find: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
    };

    const { service } = createServiceWithMockManager(mockManager);

    await expect(
      service.submitAttempt('att-1', { answers: [] }, mockStudent),
    ).rejects.toThrow(BadRequestException);
  });

  it('grades answers internally, withholds result as FLAGGED_FOR_INSTRUCTOR at 3+ violations, and logs ATTEMPT_FLAGGED', async () => {
    const startedAt = new Date(Date.now() - 120 * 1000);
    const mockAttempt = {
      attempt_id: 'att-2',
      quiz_id: 'quiz-1',
      student_id: mockStudent.user_id,
      started_at: startedAt,
      submitted_at: null,
      status: AttemptStatus.FLAGGED,
      violation_count: 3,
      score: 0,
      total_marks: 3,
      percentage: 0,
      passed: false,
    };
    const mockQuiz = {
      quiz_id: 'quiz-1',
      duration_minutes: 10,
      passing_score: 60,
      mode: QuizMode.PROCTORED_EXAM,
      title: 'Test Exam',
    };
    const mockAnswers = [
      {
        answer_id: 'ans-1',
        attempt_id: 'att-2',
        question_id: 'q-1',
        selected_option_id: null,
        time_spent_seconds: 0,
        is_correct: false,
        question: {
          question_id: 'q-1',
          marks: 2,
          options: [
            { option_id: 'opt-1', is_correct: true },
            { option_id: 'opt-2', is_correct: false },
          ],
        },
      },
      {
        answer_id: 'ans-2',
        attempt_id: 'att-2',
        question_id: 'q-2',
        selected_option_id: null,
        time_spent_seconds: 0,
        is_correct: false,
        question: {
          question_id: 'q-2',
          marks: 1,
          options: [
            { option_id: 'opt-3', is_correct: false },
            { option_id: 'opt-4', is_correct: true },
          ],
        },
      },
    ];

    const savedAttemptSpy = jest.fn().mockImplementation((_entity, obj) => obj);

    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(mockAttempt)
        .mockResolvedValueOnce(mockQuiz),
      find: jest.fn().mockResolvedValueOnce(mockAnswers),
      save: savedAttemptSpy,
      create: jest.fn().mockImplementation((_entity, data) => data),
    };

    const { service, aiService } = createServiceWithMockManager(mockManager);
    jest
      .spyOn(service, 'getAttemptDetail')
      .mockResolvedValue({ attempt_id: 'att-2' } as never);

    await service.submitAttempt(
      'att-2',
      {
        answers: [
          { question_id: 'q-1', selected_option_id: 'opt-1', time_spent_seconds: 15 },
          { question_id: 'q-2', selected_option_id: 'opt-3', time_spent_seconds: 25 },
        ],
      },
      mockStudent,
    );

    const attemptSaveCall = savedAttemptSpy.mock.calls.find(
      (call) => call[0] === QuizAttempt,
    );
    expect(attemptSaveCall).toBeDefined();
    const saved = attemptSaveCall![1];
    expect(saved.score).toBe(2);
    expect(saved.total_marks).toBe(3);
    expect(saved.percentage).toBe(66.67);
    expect(saved.passed).toBe(true);
    expect(saved.status).toBe(AttemptStatus.FLAGGED_FOR_INSTRUCTOR);
    expect(saved.is_result_released).toBe(false);
    const auditLogsSaved = savedAttemptSpy.mock.calls
      .filter((call) => call[0] === AuditLog)
      .map((call) => call[1].action_type);
    expect(auditLogsSaved).toContain(AuditActionType.ATTEMPT_FLAGGED);
    expect(aiService.recalibrateQuestions).not.toHaveBeenCalled();
    expect(
      savedAttemptSpy.mock.calls.filter((c) => c[0] === AttemptAnswer).length,
    ).toBe(2);
  });

  it('triggers AI recalibration on clean released submission and when Instructor/Admin approves flagged attempt', async () => {
    const startedAt = new Date(Date.now() - 90 * 1000);
    const cleanAttempt = {
      attempt_id: 'att-clean',
      quiz_id: 'quiz-1',
      student_id: mockStudent.user_id,
      started_at: startedAt,
      submitted_at: null,
      status: AttemptStatus.IN_PROGRESS,
      violation_count: 0,
      score: 0,
      total_marks: 1,
      percentage: 0,
      passed: false,
    };
    const mockQuiz = {
      quiz_id: 'quiz-1',
      instructor_id: 'inst-1',
      duration_minutes: 10,
      passing_score: 60,
      mode: QuizMode.PROCTORED_EXAM,
      title: 'Clean Exam',
    };
    const cleanAnswers = [
      {
        answer_id: 'ans-1',
        attempt_id: 'att-clean',
        question_id: 'q-clean-1',
        selected_option_id: null,
        time_spent_seconds: 0,
        is_correct: false,
        question: {
          question_id: 'q-clean-1',
          marks: 1,
          options: [{ option_id: 'opt-1', is_correct: true }],
        },
      },
    ];

    const cleanManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(cleanAttempt)
        .mockResolvedValueOnce(mockQuiz),
      find: jest.fn().mockResolvedValueOnce(cleanAnswers),
      save: jest.fn().mockImplementation((_e, obj) => obj),
      create: jest.fn().mockImplementation((_e, d) => d),
    };
    const { service: submitSvc, aiService: submitAi } =
      createServiceWithMockManager(cleanManager);
    jest
      .spyOn(submitSvc, 'getAttemptDetail')
      .mockResolvedValue({ attempt_id: 'att-clean' } as never);

    await submitSvc.submitAttempt(
      'att-clean',
      {
        answers: [
          {
            question_id: 'q-clean-1',
            selected_option_id: 'opt-1',
            time_spent_seconds: 20,
          },
        ],
      },
      mockStudent,
    );
    expect(submitAi.recalibrateQuestions).toHaveBeenCalledWith(
      ['q-clean-1'],
      cleanManager,
    );

    const instructorUser: User = {
      ...mockStudent,
      user_id: 'inst-1',
      role: UserRole.INSTRUCTOR,
    };
    const flaggedAttempt = {
      attempt_id: 'att-flagged',
      quiz_id: 'quiz-1',
      student_id: mockStudent.user_id,
      status: AttemptStatus.FLAGGED_FOR_INSTRUCTOR,
      is_result_released: false,
    };
    const approveManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(flaggedAttempt)
        .mockResolvedValueOnce(mockQuiz),
      find: jest.fn().mockResolvedValueOnce([{ question_id: 'q-rel-1' }]),
      save: jest.fn().mockImplementation((_e, obj) => obj),
      create: jest.fn().mockImplementation((_e, d) => d),
    };
    const { service: approveSvc, aiService: approveAi } =
      createServiceWithMockManager(approveManager);

    const released = await approveSvc.reviewInstructorAttempt(
      'att-flagged',
      { action: 'APPROVE', note: 'Verified' },
      instructorUser,
    );
    expect(released.status).toBe(AttemptStatus.RELEASED);
    expect(released.is_result_released).toBe(true);
    expect(approveAi.recalibrateQuestions).toHaveBeenCalledWith(
      ['q-rel-1'],
      approveManager,
    );
  });

  it('excludes PRACTICE quizzes from student overall KPI stats and score trend', async () => {
    const attemptRepo = {
      find: jest.fn().mockResolvedValue([
        {
          attempt_id: 'att-practice',
          submitted_at: new Date('2026-11-20T10:00:00Z'),
          percentage: 100,
          passed: true,
          violation_count: 0,
          quiz: {
            mode: QuizMode.PRACTICE,
            title: 'Practice Drill',
            passing_score: 60,
          },
        },
        {
          attempt_id: 'att-exam-1',
          submitted_at: new Date('2026-11-21T10:00:00Z'),
          percentage: 80,
          passed: true,
          violation_count: 1,
          quiz: {
            mode: QuizMode.PROCTORED_EXAM,
            title: 'Midterm Exam',
            passing_score: 70,
          },
        },
        {
          attempt_id: 'att-exam-2',
          submitted_at: new Date('2026-11-22T10:00:00Z'),
          percentage: 50,
          passed: false,
          violation_count: 0,
          quiz: {
            mode: QuizMode.PROCTORED_EXAM,
            title: 'Final Exam',
            passing_score: 70,
          },
        },
      ]),
    };

    const aiService = {
      getStudentRecommendations: jest.fn().mockResolvedValue({
        category_mastery: [],
        weak_categories: [],
        recommendations: [],
      }),
    } as unknown as AiService;

    const emptyRepo = {} as never;
    const service = new AttemptsService(
      attemptRepo as never,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      {} as DataSource,
      aiService,
    );

    const analytics = await service.getStudentAnalytics(mockStudent.user_id);

    expect(analytics.kpis.total_attempts).toBe(2);
    expect(analytics.kpis.passed_count).toBe(1);
    expect(analytics.kpis.pass_rate).toBe(50);
    expect(analytics.kpis.average_score).toBe(65);
    expect(analytics.kpis.best_score).toBe(80);
    expect(analytics.kpis.total_violations).toBe(1);
    expect(analytics.score_trend).toHaveLength(2);
    expect(analytics.score_trend.every((t) => t.mode === QuizMode.PROCTORED_EXAM)).toBe(true);
    expect(analytics.recent_attempts).toHaveLength(3);
  });

  it('blocks starting a published practice quiz or proctored exam once deadline_at has passed', async () => {
    const expiredPracticeQuiz = {
      quiz_id: 'quiz-expired',
      category_id: 'cat-1',
      title: 'Expired Practice Drill',
      mode: QuizMode.PRACTICE,
      duration_minutes: 15,
      total_questions: 5,
      passing_score: 60,
      is_published: true,
      deadline_at: new Date(Date.now() - 60_000),
    };

    const quizRepo = {
      findOne: jest.fn().mockResolvedValue(expiredPracticeQuiz),
    };

    const emptyRepo = {} as never;
    const service = new AttemptsService(
      emptyRepo,
      emptyRepo,
      quizRepo as never,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      {} as DataSource,
      {} as AiService,
    );

    await expect(
      service.startAttempt('quiz-expired', mockStudent),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects attempt submissions received after the quiz deadline plus grace window', async () => {
    const startedAt = new Date(Date.now() - 120 * 1000);
    const mockAttempt = {
      attempt_id: 'att-late',
      quiz_id: 'quiz-1',
      student_id: mockStudent.user_id,
      started_at: startedAt,
      submitted_at: null,
      status: AttemptStatus.IN_PROGRESS,
      violation_count: 0,
    };
    const mockQuiz = {
      quiz_id: 'quiz-1',
      duration_minutes: 30,
      passing_score: 60,
      mode: QuizMode.PROCTORED_EXAM,
      title: 'Closed Exam',
      deadline_at: new Date(Date.now() - 30 * 1000), // passed 30s ago (> 10s grace)
    };

    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(mockAttempt)
        .mockResolvedValueOnce(mockQuiz),
      find: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
    };

    const { service } = createServiceWithMockManager(mockManager);

    await expect(
      service.submitAttempt('att-late', { answers: [] }, mockStudent),
    ).rejects.toThrow(ForbiddenException);
  });

  it('masks unreleased scores for students, blocks withheld PDFs, and handles instructor & admin two-tier decisions', async () => {
    const instructorUser: User = {
      ...mockStudent,
      user_id: 'inst-1',
      role: UserRole.INSTRUCTOR,
    };
    const adminUser: User = {
      ...mockStudent,
      user_id: 'admin-1',
      role: UserRole.ADMIN,
    };

    const withheldAttempt = {
      attempt_id: 'att-hold',
      quiz_id: 'quiz-1',
      student_id: mockStudent.user_id,
      started_at: new Date(),
      submitted_at: new Date(),
      score: 8,
      total_marks: 10,
      percentage: 80,
      passed: true,
      status: AttemptStatus.FLAGGED_FOR_INSTRUCTOR,
      is_result_released: false,
      violation_count: 3,
      review_note: null as string | null,
      reviewed_by: null as string | null,
      quiz: {
        quiz_id: 'quiz-1',
        instructor_id: 'inst-1',
        title: 'OS Exam',
        mode: QuizMode.PROCTORED_EXAM,
        passing_score: 60,
      },
      answers: [
        {
          answer_id: 'ans-1',
          question_id: 'q-1',
          selected_option_id: 'opt-1',
          time_spent_seconds: 10,
          is_correct: true,
          question: {
            question_id: 'q-1',
            category_id: 'cat-1',
            question_text: 'Sample',
            image_url: null,
            declared_difficulty: 'MEDIUM',
            ai_predicted_difficulty: 'MEDIUM',
            marks: 10,
            explanation: 'Secret',
            options: [
              { option_id: 'opt-1', question_id: 'q-1', option_text: 'A', is_correct: true },
            ],
          },
        },
      ],
    };

    const attemptRepo = {
      findOne: jest.fn().mockResolvedValue(withheldAttempt),
    };
    const auditRepo = {
      find: jest.fn().mockResolvedValue([]),
    };
    const service = new AttemptsService(
      attemptRepo as never,
      {} as never,
      {} as never,
      {} as never,
      auditRepo as never,
      {} as never,
      {} as DataSource,
      {} as AiService,
    );

    const detailForStudent = await service.getAttemptDetail('att-hold', mockStudent);
    expect(detailForStudent.score).toBeNull();
    expect(detailForStudent.percentage).toBeNull();
    expect(detailForStudent.passed).toBeNull();
    expect(detailForStudent.is_result_released).toBe(false);
    expect(detailForStudent.answers[0].is_correct).toBeUndefined();
    expect(detailForStudent.answers[0].question.explanation).toBeUndefined();

    await expect(
      service.getAttemptForPdf('att-hold', mockStudent),
    ).rejects.toThrow('Result is withheld pending integrity review');

    // Instructor escalates -> ESCALATED_TO_ADMIN
    const saveSpy = jest.fn().mockImplementation((_e, obj) => obj);
    const reviewManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(withheldAttempt)
        .mockResolvedValueOnce({ quiz_id: 'quiz-1', instructor_id: 'inst-1', title: 'OS Exam' })
        .mockResolvedValueOnce(withheldAttempt)
        .mockResolvedValueOnce({ quiz_id: 'quiz-1', instructor_id: 'inst-1', title: 'OS Exam' }),
      save: saveSpy,
      create: jest.fn().mockImplementation((_e, d) => d),
    };
    const { service: reviewService } = createServiceWithMockManager(reviewManager);

    const escalated = await reviewService.reviewInstructorAttempt(
      'att-hold',
      { action: 'ESCALATE', note: 'Multiple tab switches during essay section' },
      instructorUser,
    );
    expect(escalated.status).toBe(AttemptStatus.ESCALATED_TO_ADMIN);
    expect(escalated.is_result_released).toBe(false);
    expect(escalated.review_note).toBe('Multiple tab switches during essay section');

    // Admin invalidates -> INVALIDATED, score = 0, released = true
    const invalidated = await reviewService.reviewAdminAttempt(
      'att-hold',
      { action: 'INVALIDATE', note: 'Confirmed unauthorized tab switches' },
      adminUser,
    );
    expect(invalidated.status).toBe(AttemptStatus.INVALIDATED);
    expect(invalidated.score).toBe(0);
    expect(invalidated.percentage).toBe(0);
    expect(invalidated.passed).toBe(false);
    expect(invalidated.is_result_released).toBe(true);
    expect(invalidated.reviewed_by).toBe('admin-1');
  });

  it('never draws duplicate question IDs or duplicate question texts into a single quiz attempt', async () => {
    const mockQuiz = {
      quiz_id: 'quiz-dedup',
      category_id: 'cat-1',
      title: 'Unique Questions Test',
      mode: QuizMode.PROCTORED_EXAM,
      duration_minutes: 15,
      total_questions: 3,
      passing_score: 60,
      is_published: true,
      deadline_at: null,
    };

    const qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([
        { question_id: 'q-1', question_text: 'What is HTTP?' },
        { question_id: 'q-1', question_text: 'What is HTTP?' },
        { question_id: 'q-dup', question_text: '  what   is HTTP? ' },
        { question_id: 'q-2', question_text: 'What is TCP?' },
        { question_id: 'q-3', question_text: 'What is DNS?' },
      ]),
    };

    const questionRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      find: jest.fn().mockResolvedValue([
        { question_id: 'q-1', category_id: 'cat-1', question_text: 'What is HTTP?', marks: 1, options: [{ option_id: 'o1', option_text: 'Protocol' }] },
        { question_id: 'q-2', category_id: 'cat-1', question_text: 'What is TCP?', marks: 1, options: [{ option_id: 'o2', option_text: 'Transport' }] },
        { question_id: 'q-3', category_id: 'cat-1', question_text: 'What is DNS?', marks: 1, options: [{ option_id: 'o3', option_text: 'Resolution' }] },
      ]),
    };

    const quizRepo = { findOne: jest.fn().mockResolvedValue(mockQuiz) };
    const mockManager = {
      create: jest.fn().mockImplementation((_e, data) => data),
      save: jest.fn().mockImplementation((_e, obj) => ({
        attempt_id: 'att-dedup',
        ...obj,
      })),
    };
    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) => cb(mockManager)),
    } as unknown as DataSource;

    const service = new AttemptsService(
      {} as never,
      {} as never,
      quizRepo as never,
      questionRepo as never,
      {} as never,
      {} as never,
      dataSource,
      {} as AiService,
    );

    const started = await service.startAttempt('quiz-dedup', mockStudent);
    const returnedIds = started.questions.map((q) => q.question_id);
    expect(returnedIds).toEqual(['q-1', 'q-2', 'q-3']);
    expect(new Set(returnedIds).size).toBe(3);
  });

  it('enforces FLAGGED_FOR_INSTRUCTOR and is_result_released = false when autoSubmittedDueToViolation is true', async () => {
    const startedAt = new Date(Date.now() - 45 * 1000);
    const mockAttempt = {
      attempt_id: 'att-lockdown',
      quiz_id: 'quiz-1',
      student_id: mockStudent.user_id,
      started_at: startedAt,
      submitted_at: null,
      status: AttemptStatus.IN_PROGRESS,
      violation_count: 3,
      score: 0,
      total_marks: 1,
      percentage: 0,
      passed: false,
    };
    const mockQuiz = {
      quiz_id: 'quiz-1',
      duration_minutes: 10,
      passing_score: 60,
      mode: QuizMode.PROCTORED_EXAM,
      title: 'Lockdown Exam',
    };
    const savedSpy = jest.fn().mockImplementation((_e, obj) => obj);
    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(mockAttempt)
        .mockResolvedValueOnce(mockQuiz),
      find: jest.fn().mockResolvedValueOnce([]),
      save: savedSpy,
      create: jest.fn().mockImplementation((_e, d) => d),
    };

    const { service, aiService } = createServiceWithMockManager(mockManager);
    jest
      .spyOn(service, 'getAttemptDetail')
      .mockResolvedValue({ attempt_id: 'att-lockdown' } as never);

    await service.submitAttempt(
      'att-lockdown',
      { answers: [], auto_submitted: true, autoSubmittedDueToViolation: true },
      mockStudent,
    );

    const savedAttemptCall = savedSpy.mock.calls.find(
      (c) => c[0] === QuizAttempt,
    );
    expect(savedAttemptCall![1].status).toBe(AttemptStatus.FLAGGED_FOR_INSTRUCTOR);
    expect(savedAttemptCall![1].is_result_released).toBe(false);
    expect(aiService.recalibrateQuestions).not.toHaveBeenCalled();
  });
});
