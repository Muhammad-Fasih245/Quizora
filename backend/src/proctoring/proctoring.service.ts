import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AttemptStatus, AuditActionType, UserRole } from '../common/enums';
import { AuditLog } from '../entities/audit-log.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { User } from '../entities/user.entity';
import { LogProctoringDto, PROCTORING_EVENT_TYPES } from './dto/log-proctoring.dto';

@Injectable()
export class ProctoringService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
    private readonly dataSource: DataSource,
    @Optional()
    @InjectRepository(User)
    private readonly userRepo?: Repository<User>,
  ) {}

  async getAutoFlagThreshold(): Promise<number> {
    if (!this.userRepo) return 3;
    try {
      const admins = await this.userRepo.find({
        where: { role: UserRole.ADMIN },
        select: ['user_id', 'preferences'],
      });
      const configured = admins
        .map((admin) => ({
          value: Number(admin.preferences?.proctoringAutoFlagThreshold),
          updatedAt: Number(admin.preferences?.adminPolicyUpdatedAt ?? 0),
        }))
        .filter(
          (item) =>
            Number.isFinite(item.value) && item.value >= 2 && item.value <= 5,
        )
        .sort((a, b) => b.updatedAt - a.updatedAt);

      if (configured.length > 0) {
        return Math.round(configured[0].value);
      }
    } catch {
      // Fallback to platform default on lookup issues
    }
    return 3;
  }

  async getPolicy() {
    const autoFlagThreshold = await this.getAutoFlagThreshold();
    return { autoFlagThreshold };
  }

  async logViolation(dto: LogProctoringDto, user: User) {
    const attemptId = dto.attemptId ?? dto.attempt_id;
    const eventType = dto.eventType ?? dto.action_type;
    if (!attemptId || !eventType) {
      throw new BadRequestException(
        'Both attemptId and eventType are required.',
      );
    }

    const elapsedOutsideSeconds =
      dto.elapsedOutsideSeconds ??
      (typeof dto.metadata?.elapsedOutsideSeconds === 'number'
        ? dto.metadata.elapsedOutsideSeconds
        : 0);

    const threshold = await this.getAutoFlagThreshold();
    return this.dataSource.transaction(async (manager) => {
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
          'You cannot log proctoring events for another student attempt.',
        );
      }

      if (attempt.submitted_at !== null) {
        throw new BadRequestException(
          'Cannot log proctoring violation on an already submitted attempt.',
        );
      }

      attempt.violation_count += 1;
      const thresholdReached = attempt.violation_count >= threshold;
      if (thresholdReached) {
        attempt.status = AttemptStatus.FLAGGED;
      }

      await manager.save(QuizAttempt, attempt);

      const log = manager.create(AuditLog, {
        user_id: user.user_id,
        attempt_id: attempt.attempt_id,
        action_type: eventType,
        metadata: {
          ...(dto.metadata ?? {}),
          elapsedOutsideSeconds,
          strikeNumber: attempt.violation_count,
          violation_count: attempt.violation_count,
          threshold,
          auto_flagged: thresholdReached,
        },
      });
      await manager.save(AuditLog, log);

      return {
        attempt_id: attempt.attempt_id,
        violation_count: attempt.violation_count,
        threshold,
        thresholdReached,
        remainingStrikes: Math.max(0, threshold - attempt.violation_count),
        status: attempt.status,
        flagged: thresholdReached,
      };
    });
  }

  async getProctoringLogs(quizId?: string, actionType?: string, user?: User) {
    const qb = this.auditRepo
      .createQueryBuilder('log')
      .leftJoin('log.user', 'student')
      .addSelect(['student.user_id', 'student.full_name', 'student.email'])
      .leftJoin('log.attempt', 'attempt')
      .addSelect([
        'attempt.attempt_id',
        'attempt.quiz_id',
        'attempt.status',
        'attempt.violation_count',
        'attempt.percentage',
      ])
      .leftJoin('attempt.quiz', 'quiz')
      .addSelect(['quiz.quiz_id', 'quiz.title', 'quiz.mode'])
      .where('log.action_type IN (:...types)', {
        types: [...PROCTORING_EVENT_TYPES],
      })
      .orderBy('log.created_at', 'DESC')
      .take(100);

    if (quizId) {
      qb.andWhere('attempt.quiz_id = :quizId', { quizId });
    }

    if (actionType) {
      qb.andWhere('log.action_type = :actionType', { actionType });
    }

    if (user?.role === UserRole.INSTRUCTOR) {
      qb.andWhere('quiz.instructor_id = :instructorId', {
        instructorId: user.user_id,
      });
    }

    return qb.getMany();
  }
}
