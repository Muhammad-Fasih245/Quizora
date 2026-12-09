import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { AuditActionType, UserRole } from '../common/enums';
import { AuditLog } from '../entities/audit-log.entity';
import { User } from '../entities/user.entity';
import { AdminService } from './admin.service';

describe('AdminService Password Reset', () => {
  const adminActor: User = {
    user_id: 'admin-1',
    full_name: 'Elena Vance',
    email: 'admin@quizora.edu',
    password_hash: 'hashed',
    role: UserRole.ADMIN,
    created_at: new Date(),
    categories: [],
    quizzes: [],
    questions: [],
    attempts: [],
    audit_logs: [],
  };

  function createAdminService(mockManager?: Record<string, jest.Mock>) {
    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) =>
        cb(mockManager),
      ),
    } as unknown as DataSource;

    const emptyRepo = {} as never;
    return new AdminService(
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      dataSource,
    );
  }

  it('prevents admin from resetting their own password via admin user management', async () => {
    const service = createAdminService();

    await expect(
      service.updateUserPassword('admin-1', 'NewPass@123', adminActor),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when target user does not exist', async () => {
    const mockManager = {
      findOne: jest.fn().mockResolvedValue(null),
    };
    const service = createAdminService(mockManager);

    await expect(
      service.updateUserPassword('missing-user', 'NewPass@123', adminActor),
    ).rejects.toThrow(NotFoundException);
  });

  it('hashes and updates password for another user and writes PASSWORD_UPDATED audit log', async () => {
    const targetUser: Partial<User> = {
      user_id: 'student-42',
      email: 'alex@quizora.edu',
      password_hash: 'old-hash',
      role: UserRole.STUDENT,
    };

    const saveSpy = jest.fn().mockImplementation((_entity, obj) => obj);
    const mockManager = {
      findOne: jest.fn().mockResolvedValue(targetUser),
      save: saveSpy,
      create: jest.fn().mockImplementation((_entity, data) => data),
    };

    const service = createAdminService(mockManager);
    const res = await service.updateUserPassword(
      'student-42',
      'NewSecure@123',
      adminActor,
    );

    expect(res).toEqual({
      updated: true,
      user_id: 'student-42',
      email: 'alex@quizora.edu',
    });

    const userSaveCall = saveSpy.mock.calls.find((c) => c[0] === User);
    expect(userSaveCall).toBeDefined();
    expect(userSaveCall![1].password_hash).not.toBe('NewSecure@123');
    expect(
      await bcrypt.compare('NewSecure@123', userSaveCall![1].password_hash),
    ).toBe(true);

    const auditSaveCall = saveSpy.mock.calls.find((c) => c[0] === AuditLog);
    expect(auditSaveCall).toBeDefined();
    expect(auditSaveCall![1].action_type).toBe(
      AuditActionType.PASSWORD_UPDATED,
    );
  });

  it('rejects allotting more than 2 courses to an instructor', async () => {
    const service = createAdminService();

    await expect(
      service.allotInstructorCourses(
        'inst-1',
        ['cat-1', 'cat-2', 'cat-3'],
        adminActor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects course allotment for non-instructor accounts', async () => {
    const mockManager = {
      findOne: jest.fn().mockResolvedValue({
        user_id: 'student-1',
        email: 's@quizora.edu',
        role: UserRole.STUDENT,
        assignedCategories: [],
      }),
    };
    const service = createAdminService(mockManager);

    await expect(
      service.allotInstructorCourses('student-1', ['cat-1'], adminActor),
    ).rejects.toThrow(BadRequestException);
  });

  it('automatically transfers unauthorized quizzes and questions when allotting courses to an instructor', async () => {
    const mockQb = {
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([{ user_id: 'inst-new' }]),
    };

    const updateSpy = jest.fn().mockResolvedValue({ affected: 3 });
    const saveSpy = jest.fn().mockImplementation((_entity, obj) => obj);

    const mockManager = {
      findOne: jest.fn().mockResolvedValue({
        user_id: 'inst-new',
        full_name: 'Sir Rafi ul Haq',
        email: 'r@gmail.com',
        role: UserRole.INSTRUCTOR,
        created_at: new Date(),
        assignedCategories: [],
      }),
      find: jest.fn().mockResolvedValue([
        { category_id: 'cat-geo', name: 'Geography', icon: 'Globe' },
      ]),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb),
      update: updateSpy,
      save: saveSpy,
      create: jest.fn().mockImplementation((_entity, data) => data),
    };

    const service = createAdminService(mockManager);
    const res = await service.allotInstructorCourses(
      'inst-new',
      ['cat-geo'],
      adminActor,
    );

    expect(res.assignedCategories).toHaveLength(1);
    expect(updateSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ category_id: 'cat-geo' }),
      { instructor_id: 'inst-new' },
    );
  });

  it('exports users CSV with proper escaping and allotted course names', async () => {
    const userRepo = {
      find: jest.fn().mockResolvedValue([
        {
          user_id: 'u-1',
          full_name: 'Dr. Jane, PhD',
          email: 'jane@quizora.edu',
          role: UserRole.INSTRUCTOR,
          department: 'Computer Science',
          assignedCategories: [{ name: 'Algorithms' }, { name: 'Databases' }],
          created_at: new Date('2026-01-15T10:00:00.000Z'),
        },
      ]),
    };
    const emptyRepo = {} as never;
    const service = new AdminService(
      userRepo as never,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      emptyRepo,
      {} as DataSource,
    );

    const csv = await service.exportUsersCsv();
    expect(csv).toContain(
      'user_id,full_name,email,role,department,assigned_courses,created_at',
    );
    expect(csv).toContain('"Dr. Jane, PhD"');
    expect(csv).toContain('Algorithms; Databases');
  });
});
