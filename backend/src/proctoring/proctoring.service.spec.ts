import { DataSource } from 'typeorm';
import { AttemptStatus, AuditActionType, UserRole } from '../common/enums';
import { User } from '../entities/user.entity';
import { ProctoringService } from './proctoring.service';

describe('ProctoringService Violation & Auto-Flag Logic', () => {
  const student: User = {
    user_id: 'stu-1',
    full_name: 'Student One',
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

  it('increments violation_count and auto-flags attempt when violation_count reaches 3', async () => {
    const attempt = {
      attempt_id: 'att-1',
      student_id: 'stu-1',
      submitted_at: null,
      violation_count: 2,
      status: AttemptStatus.IN_PROGRESS,
    };

    const mockManager = {
      findOne: jest.fn().mockResolvedValue(attempt),
      save: jest.fn().mockImplementation((_entity, data) => data),
      create: jest.fn().mockImplementation((_entity, data) => data),
    };

    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) => cb(mockManager)),
    } as unknown as DataSource;

    const service = new ProctoringService({} as never, dataSource);
    const result = await service.logViolation(
      {
        attempt_id: 'att-1',
        action_type: AuditActionType.TAB_SWITCH,
      },
      student,
    );

    expect(result.violation_count).toBe(3);
    expect(result.status).toBe(AttemptStatus.FLAGGED);
    expect(result.flagged).toBe(true);
  });

  it('respects dynamic Admin proctoringAutoFlagThreshold preference when provided', async () => {
    const attempt = {
      attempt_id: 'att-2',
      student_id: 'stu-1',
      submitted_at: null,
      violation_count: 1,
      status: AttemptStatus.IN_PROGRESS,
    };

    const mockManager = {
      findOne: jest.fn().mockResolvedValue(attempt),
      save: jest.fn().mockImplementation((_entity, data) => data),
      create: jest.fn().mockImplementation((_entity, data) => data),
    };

    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) => cb(mockManager)),
    } as unknown as DataSource;

    const userRepo = {
      find: jest.fn().mockResolvedValue([
        {
          user_id: 'admin-old',
          preferences: {
            proctoringAutoFlagThreshold: 5,
            adminPolicyUpdatedAt: 1000,
          },
        },
        {
          user_id: 'admin-latest',
          preferences: {
            proctoringAutoFlagThreshold: 2,
            adminPolicyUpdatedAt: 2000,
          },
        },
      ]),
    };

    const service = new ProctoringService(
      {} as never,
      dataSource,
      userRepo as never,
    );
    const result = await service.logViolation(
      {
        attempt_id: 'att-2',
        action_type: AuditActionType.WINDOW_BLUR,
      },
      student,
    );

    expect(result.violation_count).toBe(2);
    expect(result.threshold).toBe(2);
    expect(result.thresholdReached).toBe(true);
    expect(result.remainingStrikes).toBe(0);
    expect(result.flagged).toBe(true);
    expect(result.status).toBe(AttemptStatus.FLAGGED);
  });

  it('supports camelCase { attemptId, eventType, elapsedOutsideSeconds } for PROLONGED_ABSENCE_5S and 10S ticks', async () => {
    const attempt = {
      attempt_id: 'att-3',
      student_id: 'stu-1',
      submitted_at: null,
      violation_count: 1,
      status: AttemptStatus.IN_PROGRESS,
    };

    const createdLogs: Array<{ action_type: AuditActionType; metadata: Record<string, unknown> }> = [];
    const mockManager = {
      findOne: jest.fn().mockResolvedValue(attempt),
      save: jest.fn().mockImplementation((_entity, data) => data),
      create: jest.fn().mockImplementation((_entity, data) => {
        if (data?.action_type) createdLogs.push(data);
        return data;
      }),
    };

    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) => cb(mockManager)),
    } as unknown as DataSource;

    const service = new ProctoringService({} as never, dataSource);

    const tick5 = await service.logViolation(
      {
        attemptId: 'att-3',
        eventType: AuditActionType.PROLONGED_ABSENCE_5S,
        elapsedOutsideSeconds: 5,
      },
      student,
    );
    expect(tick5.violation_count).toBe(2);
    expect(tick5.thresholdReached).toBe(false);
    expect(tick5.remainingStrikes).toBe(1);
    expect(createdLogs[0].action_type).toBe(AuditActionType.PROLONGED_ABSENCE_5S);
    expect(createdLogs[0].metadata.elapsedOutsideSeconds).toBe(5);
    expect(createdLogs[0].metadata.strikeNumber).toBe(2);

    const tick10 = await service.logViolation(
      {
        attemptId: 'att-3',
        eventType: AuditActionType.PROLONGED_ABSENCE_10S,
        elapsedOutsideSeconds: 10,
      },
      student,
    );
    expect(tick10.violation_count).toBe(3);
    expect(tick10.thresholdReached).toBe(true);
    expect(tick10.remainingStrikes).toBe(0);
    expect(tick10.status).toBe(AttemptStatus.FLAGGED);
    expect(createdLogs[1].metadata.strikeNumber).toBe(3);
  });
});
