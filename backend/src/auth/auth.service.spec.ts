import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource } from 'typeorm';
import { AiService } from '../ai/ai.service';
import { AuditActionType, UserRole } from '../common/enums';
import { AttemptAnswer } from '../entities/attempt-answer.entity';
import { AuditLog } from '../entities/audit-log.entity';
import { Question } from '../entities/question.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { User } from '../entities/user.entity';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

describe('AuthService Student Data & Account Deletion', () => {
  it('deletes student audit logs, attempt answers, quiz attempts, and user inside transaction', async () => {
    const student: Partial<User> = {
      user_id: 'stu-123',
      full_name: 'Student Delete Test',
      email: 'delete@quizora.edu',
      role: UserRole.STUDENT,
    };

    const deleteCalls: Array<{ entity: unknown; criteria: unknown }> = [];

    const mockQb = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([{ question_id: 'q-1' }]),
    };

    const mockManager = {
      findOne: jest.fn().mockResolvedValue(student),
      find: jest
        .fn()
        .mockResolvedValueOnce([{ attempt_id: 'att-1' }, { attempt_id: 'att-2' }])
        .mockResolvedValueOnce([{ question_id: 'q-1' }, { question_id: 'q-2' }]),
      delete: jest.fn().mockImplementation((entity, criteria) => {
        deleteCalls.push({ entity, criteria });
        return { affected: 1 };
      }),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      getRepository: jest.fn().mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(mockQb),
      }),
    };

    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) => cb(mockManager)),
    } as unknown as DataSource;

    const aiService = {
      recalibrateQuestions: jest.fn().mockResolvedValue({ updated: 1 }),
    } as unknown as AiService;

    const service = new AuthService(
      {} as never,
      {} as never,
      {} as never,
      dataSource,
      aiService,
    );

    const res = await service.deleteStudentAccount('stu-123');

    expect(res).toEqual({
      deleted: true,
      user_id: 'stu-123',
      deleted_attempts: 2,
    });
    expect(deleteCalls.some((c) => c.entity === AttemptAnswer)).toBe(true);
    expect(deleteCalls.some((c) => c.entity === QuizAttempt)).toBe(true);
    expect(deleteCalls.some((c) => c.entity === AuditLog)).toBe(true);
    expect(deleteCalls.some((c) => c.entity === User)).toBe(true);
    expect(mockManager.update).toHaveBeenCalledWith(
      Question,
      expect.anything(),
      { ai_predicted_difficulty: null, ai_confidence: null },
    );
    expect(aiService.recalibrateQuestions).toHaveBeenCalledWith(
      ['q-1'],
      mockManager,
    );
  });

  it('rejects non-student account self-deletion', async () => {
    const instructor: Partial<User> = {
      user_id: 'inst-1',
      role: UserRole.INSTRUCTOR,
    };
    const mockManager = {
      findOne: jest.fn().mockResolvedValue(instructor),
    };
    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) => cb(mockManager)),
    } as unknown as DataSource;

    const service = new AuthService(
      {} as never,
      {} as never,
      {} as never,
      dataSource,
      {} as never,
    );

    await expect(service.deleteStudentAccount('inst-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('updates full_name and email in updateProfile and blocks duplicate emails', async () => {
    const existingUser: Partial<User> = {
      user_id: 'u-1',
      full_name: 'Old Name',
      email: 'old@quizora.edu',
      role: UserRole.ADMIN,
      created_at: new Date(),
    };

    const dupQb = {
      where: jest.fn().mockReturnThis(),
      getOne: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ user_id: 'other-user', email: 'taken@quizora.edu' }),
    };

    const userRepo = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(existingUser)
        .mockResolvedValueOnce(existingUser),
      createQueryBuilder: jest.fn().mockReturnValue(dupQb),
      save: jest.fn().mockImplementation((u) => Promise.resolve(u)),
    };

    const service = new AuthService(
      userRepo as never,
      {} as never,
      {} as never,
      {} as DataSource,
      {} as AiService,
    );

    const updated = await service.updateProfile('u-1', {
      full_name: 'New Name',
      email: 'NEW@quizora.edu',
    });
    expect(updated.full_name).toBe('New Name');
    expect(updated.email).toBe('new@quizora.edu');

    await expect(
      service.updateProfile('u-1', { email: 'taken@quizora.edu' }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates department, bio, avatar_color and merges preferences in updateProfile', async () => {
    const existingUser: Partial<User> = {
      user_id: 'u-prof',
      full_name: 'Student A',
      email: 'stu@quizora.edu',
      role: UserRole.STUDENT,
      department: null,
      bio: null,
      avatar_color: 'indigo',
      preferences: { enableQuizShortcuts: true, existingKey: 'keep' },
      created_at: new Date(),
    };

    const userRepo = {
      findOne: jest.fn().mockResolvedValue(existingUser),
      save: jest.fn().mockImplementation((u) => Promise.resolve(u)),
    };

    const service = new AuthService(
      userRepo as never,
      {} as never,
      {} as never,
      {} as DataSource,
      {} as AiService,
    );

    const updated = await service.updateProfile('u-prof', {
      department: 'CS-2026-042',
      bio: 'Focus on Distributed Systems',
      avatar_color: 'emerald',
      preferences: { warnOnUnansweredSubmit: false },
    });

    expect(updated.department).toBe('CS-2026-042');
    expect(updated.bio).toBe('Focus on Distributed Systems');
    expect(updated.avatar_color).toBe('emerald');
    expect(updated.preferences).toEqual({
      enableQuizShortcuts: true,
      existingKey: 'keep',
      warnOnUnansweredSubmit: false,
    });
  });

  it('supports camelCase { currentPassword, newPassword } and getMyActivity top 5', async () => {
    const currentHash = await bcrypt.hash('OldSecret@1', 10);
    const userRecord: Partial<User> = {
      user_id: 'u-stu',
      email: 's@quizora.edu',
      role: UserRole.STUDENT,
      password_hash: currentHash,
    };

    const qbUser = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(userRecord),
    };
    const userRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qbUser),
      save: jest.fn().mockImplementation((u) => Promise.resolve(u)),
    };

    const activityMock = [
      { log_id: 'log-1', action_type: AuditActionType.LOGIN },
      { log_id: 'log-2', action_type: AuditActionType.PASSWORD_UPDATED },
    ];
    const qbAudit = {
      leftJoin: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(activityMock),
    };
    const auditLogRepo = {
      create: jest.fn().mockImplementation((d) => d),
      save: jest.fn().mockResolvedValue({}),
      createQueryBuilder: jest.fn().mockReturnValue(qbAudit),
    };

    const service = new AuthService(
      userRepo as never,
      auditLogRepo as never,
      {} as never,
      {} as DataSource,
      {} as AiService,
    );

    const res = await service.changeOwnPassword('u-stu', {
      currentPassword: 'OldSecret@1',
      newPassword: 'NewSecret@2',
    });
    expect(res.updated).toBe(true);
    expect(await bcrypt.compare('NewSecret@2', userRecord.password_hash!)).toBe(true);

    const logs = await service.getMyActivity('u-stu');
    expect(qbAudit.take).toHaveBeenCalledWith(5);
    expect(logs).toHaveLength(2);
  });

  it('performs case-insensitive email lookup during login', async () => {
    const passHash = await bcrypt.hash('InstructorNew@123', 10);
    const instructorRecord: Partial<User> = {
      user_id: 'inst-mixed',
      full_name: 'Prof. Faheem',
      email: 'Feheemullah@quizora.edu.pk',
      role: UserRole.INSTRUCTOR,
      password_hash: passHash,
      created_at: new Date(),
    };

    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(instructorRecord),
    };

    const userRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
    const auditLogRepo = {
      create: jest.fn().mockImplementation((d) => d),
      save: jest.fn().mockResolvedValue({}),
    };
    const jwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
    };

    const service = new AuthService(
      userRepo as never,
      auditLogRepo as never,
      jwtService as never,
      {} as DataSource,
      {} as AiService,
    );

    const result = await service.login({
      email: 'Feheemullah@quizora.edu.pk',
      password: 'InstructorNew@123',
    });

    expect(qb.where).toHaveBeenCalledWith('LOWER(user.email) = :email', {
      email: 'feheemullah@quizora.edu.pk',
    });
    expect(result.access_token).toBe('mock-jwt-token');
    expect(result.user.email).toBe('Feheemullah@quizora.edu.pk');
  });

  it('verifies current password and updates password in changeOwnPassword', async () => {
    const currentHash = await bcrypt.hash('OldPass@123', 10);
    const userRecord: Partial<User> = {
      user_id: 'u-admin',
      email: 'admin@quizora.edu',
      role: UserRole.ADMIN,
      password_hash: currentHash,
    };

    const qb = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(userRecord),
    };

    const userRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      save: jest.fn().mockImplementation((u) => Promise.resolve(u)),
    };

    const auditLogRepo = {
      create: jest.fn().mockImplementation((d) => d),
      save: jest.fn().mockResolvedValue({}),
    };

    const service = new AuthService(
      userRepo as never,
      auditLogRepo as never,
      {} as never,
      {} as DataSource,
      {} as AiService,
    );

    await expect(
      service.changeOwnPassword('u-admin', {
        current_password: 'WrongPassword',
        new_password: 'NewPass@123',
      }),
    ).rejects.toThrow(UnauthorizedException);

    const res = await service.changeOwnPassword('u-admin', {
      current_password: 'OldPass@123',
      new_password: 'NewPass@123',
    });

    expect(res.updated).toBe(true);
    expect(await bcrypt.compare('NewPass@123', userRecord.password_hash!)).toBe(true);
    expect(auditLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action_type: AuditActionType.PASSWORD_UPDATED,
      }),
    );
  });

  it('allows login DTO validation and lookup for legacy emails like Abd.@quizora.edu.pk', async () => {
    const dto = plainToInstance(LoginDto, {
      email: ' Abd.@quizora.edu.pk ',
      password: 'NewPassword123',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.email).toBe('Abd.@quizora.edu.pk');
  });

  it('validates UpdateProfileDto and ChangePasswordDto with extended fields', async () => {
    const profileDto = plainToInstance(UpdateProfileDto, {
      full_name: 'Student A',
      department: '   ',
      bio: null,
      avatar_color: 'emerald',
      preferences: { enableQuizShortcuts: false },
    });
    const profileErrors = await validate(profileDto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(profileErrors).toHaveLength(0);
    expect(profileDto.department).toBeNull();
    expect(profileDto.bio).toBeNull();

    const passDto = plainToInstance(ChangePasswordDto, {
      currentPassword: 'OldPassword1',
      newPassword: 'NewPassword2',
    });
    const passErrors = await validate(passDto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(passErrors).toHaveLength(0);
  });

  it('forbids instructors from self-changing passwords via changeOwnPassword', async () => {
    const currentHash = await bcrypt.hash('InstPass@123', 10);
    const instructorRecord: Partial<User> = {
      user_id: 'u-inst',
      email: 'inst@quizora.edu',
      role: UserRole.INSTRUCTOR,
      password_hash: currentHash,
    };

    const qb = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(instructorRecord),
    };

    const userRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      save: jest.fn(),
    };

    const service = new AuthService(
      userRepo as never,
      {} as never,
      {} as never,
      {} as DataSource,
      {} as AiService,
    );

    await expect(
      service.changeOwnPassword('u-inst', {
        currentPassword: 'InstPass@123',
        newPassword: 'NewInstPass@456',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(userRepo.save).not.toHaveBeenCalled();
  });
});
