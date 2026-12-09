import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AttemptStatus, QuizMode, UserRole } from '../common/enums';
import { User } from '../entities/user.entity';
import { QuizzesService } from './quizzes.service';

describe('QuizzesService Instructor Attempts & Ownership', () => {
  const ownerInstructor: User = {
    user_id: 'inst-owner',
    full_name: 'Sir Abdullah',
    email: 'Abd.@quizora.edu.pk',
    password_hash: 'hash',
    role: UserRole.INSTRUCTOR,
    created_at: new Date(),
    categories: [],
    quizzes: [],
    questions: [],
    attempts: [],
    audit_logs: [],
    assignedCategories: [],
  };

  const otherInstructor: User = {
    ...ownerInstructor,
    user_id: 'inst-other',
    full_name: 'Other Instructor',
    email: 'other@quizora.edu.pk',
  };

  it('throws ForbiddenException when an instructor requests attempts for another instructor quiz', async () => {
    const quizRepo = {
      findOne: jest.fn().mockResolvedValue({
        quiz_id: 'quiz-1',
        instructor_id: 'inst-owner',
        title: 'TCP Exam',
      }),
    };
    const service = new QuizzesService(
      quizRepo as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.getQuizAttempts('quiz-1', otherInstructor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('computes attempt summary metrics and unique student count accurately', async () => {
    const quizRepo = {
      findOne: jest.fn().mockResolvedValue({
        quiz_id: 'quiz-1',
        instructor_id: 'inst-owner',
        title: 'Computer Networks Midterm',
        description: 'Desc',
        mode: QuizMode.PROCTORED_EXAM,
        duration_minutes: 20,
        total_questions: 10,
        passing_score: 60,
        is_published: true,
        category: { category_id: 'cat-1', name: 'Computer Networks' },
      }),
    };

    const attempts = [
      {
        attempt_id: 'att-1',
        student_id: 'stu-1',
        student: { user_id: 'stu-1', full_name: 'Student One', email: 's1@gmail.com' },
        score: 8,
        total_marks: 10,
        percentage: 80,
        passed: true,
        status: AttemptStatus.SUBMITTED,
        violation_count: 0,
        started_at: new Date('2026-11-28T10:00:00Z'),
        submitted_at: new Date('2026-11-28T10:15:00Z'),
      },
      {
        attempt_id: 'att-2',
        student_id: 'stu-1',
        student: { user_id: 'stu-1', full_name: 'Student One', email: 's1@gmail.com' },
        score: 5,
        total_marks: 10,
        percentage: 50,
        passed: false,
        status: AttemptStatus.FLAGGED,
        violation_count: 3,
        started_at: new Date('2026-11-28T11:00:00Z'),
        submitted_at: new Date('2026-11-28T11:10:00Z'),
      },
    ];

    const attemptQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(attempts),
    };

    const service = new QuizzesService(
      quizRepo as never,
      {} as never,
      {} as never,
      { createQueryBuilder: jest.fn().mockReturnValue(attemptQb) } as never,
    );

    const res = await service.getQuizAttempts('quiz-1', ownerInstructor);

    expect(res.summary).toEqual({
      totalAttempts: 2,
      uniqueStudentsCount: 1,
      averageScore: 6.5,
      averagePercentage: 65,
      passRate: 50,
      flaggedCount: 1,
    });
    expect(res.attempts).toHaveLength(2);
  });

  it('allows owner instructor with assigned course to set and clear quiz deadline, and rejects past deadlines', async () => {
    const instructorWithCourse: User = {
      ...ownerInstructor,
      assignedCategories: [{ category_id: 'cat-1', name: 'Computer Networks' } as never],
    };

    const existingQuiz = {
      quiz_id: 'quiz-1',
      category_id: 'cat-1',
      instructor_id: 'inst-owner',
      title: 'Published Practice Quiz',
      mode: QuizMode.PRACTICE,
      is_published: true,
      deadline_at: null as Date | null,
    };

    const quizRepo = {
      findOne: jest.fn().mockResolvedValue(existingQuiz),
      save: jest.fn().mockImplementation((q) => Promise.resolve(q)),
    };

    const service = new QuizzesService(
      quizRepo as never,
      {} as never,
      {} as never,
      {} as never,
    );
    jest
      .spyOn(service, 'findOne')
      .mockImplementation(async () => ({ ...existingQuiz, available_questions: 10 } as never));

    // Past deadline is rejected
    const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    await expect(
      service.setDeadline('quiz-1', pastIso, instructorWithCourse),
    ).rejects.toThrow(BadRequestException);

    // Other instructor is forbidden
    await expect(
      service.setDeadline('quiz-1', new Date(Date.now() + 3600 * 1000).toISOString(), otherInstructor),
    ).rejects.toThrow(ForbiddenException);

    // Future deadline succeeds
    const futureIso = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const updated = await service.setDeadline('quiz-1', futureIso, instructorWithCourse);
    expect(existingQuiz.deadline_at).toEqual(new Date(futureIso));
    expect(updated.deadline_at).toEqual(new Date(futureIso));

    // Clearing deadline back to null succeeds
    const cleared = await service.setDeadline('quiz-1', null, instructorWithCourse);
    expect(existingQuiz.deadline_at).toBeNull();
    expect(cleared.deadline_at).toBeNull();
  });
});
