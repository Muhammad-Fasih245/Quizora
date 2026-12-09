import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, IsNull, Repository } from 'typeorm';
import { AttemptStatus, UserRole } from '../common/enums';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { Quiz } from '../entities/quiz.entity';
import { User } from '../entities/user.entity';

export interface NotificationItem {
  id: string;
  type: 'QUIZ_PUBLISHED' | 'RESULT_GRADED' | 'PROCTORING_FLAG';
  title: string;
  message: string;
  created_at: Date;
  severity: 'info' | 'success' | 'warning' | 'danger';
  link: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Quiz)
    private readonly quizRepo: Repository<Quiz>,
    @InjectRepository(QuizAttempt)
    private readonly attemptRepo: Repository<QuizAttempt>,
  ) {}

  async getUserNotifications(user: User): Promise<NotificationItem[]> {
    const notifications: NotificationItem[] = [];

    const recentQuizzes = await this.quizRepo.find({
      where:
        user.role === UserRole.INSTRUCTOR
          ? { is_published: true, instructor_id: user.user_id }
          : { is_published: true },
      relations: ['category'],
      order: { created_at: 'DESC' },
      take: 6,
    });

    const nowMs = Date.now();
    for (const quiz of recentQuizzes) {
      const deadlineMs = quiz.deadline_at
        ? new Date(quiz.deadline_at).getTime()
        : null;
      if (user.role === UserRole.STUDENT && deadlineMs !== null && deadlineMs <= nowMs) {
        continue;
      }
      const deadlineText = deadlineMs
        ? ` • Due ${new Date(deadlineMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
        : '';
      notifications.push({
        id: `quiz-${quiz.quiz_id}`,
        type: 'QUIZ_PUBLISHED',
        title: `New Quiz Available: ${quiz.title}`,
        message: `${quiz.category?.name ?? 'Assessment'} (${quiz.mode === 'PROCTORED_EXAM' ? 'Proctored Exam' : 'Practice'}) • ${quiz.total_questions} questions${deadlineText}`,
        created_at: quiz.created_at,
        severity: quiz.mode === 'PROCTORED_EXAM' ? 'warning' : 'info',
        link:
          user.role === UserRole.STUDENT
            ? '/student/explore'
            : '/instructor/quizzes',
      });
    }

    const myGraded = await this.attemptRepo.find({
      where: {
        student_id: user.user_id,
        submitted_at: Not(IsNull()),
      },
      relations: ['quiz'],
      order: { submitted_at: 'DESC' },
      take: 6,
    });

    for (const attempt of myGraded) {
      if (
        user.role === UserRole.STUDENT &&
        attempt.is_result_released === false
      ) {
        notifications.push({
          id: `result-${attempt.attempt_id}`,
          type: 'RESULT_GRADED',
          title: `Under Review: ${attempt.quiz?.title ?? 'Quiz'}`,
          message: 'Result is withheld pending integrity review.',
          created_at: attempt.submitted_at ?? attempt.started_at,
          severity: 'warning',
          link: `/student/results/${attempt.attempt_id}`,
        });
        continue;
      }

      notifications.push({
        id: `result-${attempt.attempt_id}`,
        type: 'RESULT_GRADED',
        title: `Graded: ${attempt.quiz?.title ?? 'Quiz'}`,
        message: `Scored ${attempt.percentage.toFixed(1)}% (${attempt.passed ? 'Passed' : 'Not Passed'}) • Status: ${attempt.status}`,
        created_at: attempt.submitted_at ?? attempt.started_at,
        severity:
          attempt.status === AttemptStatus.FLAGGED ||
          attempt.status === AttemptStatus.INVALIDATED
            ? 'danger'
            : attempt.passed
              ? 'success'
              : 'warning',
        link: `/student/results/${attempt.attempt_id}`,
      });
    }

    if (
      user.role === UserRole.INSTRUCTOR ||
      user.role === UserRole.ADMIN
    ) {
      const targetStatuses =
        user.role === UserRole.ADMIN
          ? [AttemptStatus.ESCALATED_TO_ADMIN, AttemptStatus.FLAGGED]
          : [AttemptStatus.FLAGGED_FOR_INSTRUCTOR, AttemptStatus.FLAGGED];

      const flagQb = this.attemptRepo
        .createQueryBuilder('attempt')
        .leftJoinAndSelect('attempt.quiz', 'quiz')
        .leftJoinAndSelect('attempt.student', 'student')
        .where('attempt.status IN (:...statuses)', {
          statuses: targetStatuses,
        })
        .orderBy('attempt.started_at', 'DESC')
        .take(5);

      if (user.role === UserRole.INSTRUCTOR) {
        flagQb.andWhere('quiz.instructor_id = :instructorId', {
          instructorId: user.user_id,
        });
      }

      const flagged = await flagQb.getMany();

      for (const flag of flagged) {
        notifications.push({
          id: `flag-${flag.attempt_id}`,
          type: 'PROCTORING_FLAG',
          title: `Proctoring Alert: ${flag.student?.full_name ?? 'Student'}`,
          message: `${flag.status === AttemptStatus.ESCALATED_TO_ADMIN ? 'Escalated to Admin' : `Flagged with ${flag.violation_count} violation(s)`} on "${flag.quiz?.title ?? 'Exam'}"`,
          created_at: flag.submitted_at ?? flag.started_at,
          severity: 'danger',
          link:
            user.role === UserRole.ADMIN
              ? '/admin/escalations'
              : '/instructor/flagged-reviews',
        });
      }
    }

    notifications.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

    return notifications.slice(0, 15);
  }
}
