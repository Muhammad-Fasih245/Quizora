import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, In, Not, Repository } from 'typeorm';
import { AttemptStatus, AuditActionType, UserRole } from '../common/enums';
import { AuditLog } from '../entities/audit-log.entity';
import { Category } from '../entities/category.entity';
import { Question } from '../entities/question.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { Quiz } from '../entities/quiz.entity';
import { User } from '../entities/user.entity';
import { QueryAuditLogsDto } from './dto/query-audit-logs.dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Quiz)
    private readonly quizRepo: Repository<Quiz>,
    @InjectRepository(Question)
    private readonly questionRepo: Repository<Question>,
    @InjectRepository(QuizAttempt)
    private readonly attemptRepo: Repository<QuizAttempt>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
    private readonly dataSource: DataSource,
  ) {}

  async getOverview() {
    const [
      totalUsers,
      totalCategories,
      totalQuizzes,
      publishedQuizzes,
      totalQuestions,
      completedAttempts,
      flaggedAttempts,
      totalAuditLogs,
    ] = await Promise.all([
      this.userRepo.count(),
      this.categoryRepo.count(),
      this.quizRepo.count(),
      this.quizRepo.count({ where: { is_published: true } }),
      this.questionRepo.count(),
      this.attemptRepo.find({
        where: {},
        select: [
          'percentage',
          'passed',
          'status',
          'submitted_at',
          'is_result_released',
        ],
      }),
      this.attemptRepo.count({
        where: {
          status: In([
            AttemptStatus.FLAGGED,
            AttemptStatus.FLAGGED_FOR_INSTRUCTOR,
            AttemptStatus.ESCALATED_TO_ADMIN,
          ]),
        },
      }),
      this.auditRepo.count(),
    ]);

    const submitted = completedAttempts.filter(
      (a) => a.submitted_at !== null && a.is_result_released !== false,
    );
    const avgScore =
      submitted.length > 0
        ? Math.round(
            (submitted.reduce((s, a) => s + a.percentage, 0) /
              submitted.length) *
              10,
          ) / 10
        : 0;

    const roleCountsRaw = await this.userRepo
      .createQueryBuilder('u')
      .select('u.role', 'role')
      .addSelect('COUNT(*)', 'count')
      .groupBy('u.role')
      .getRawMany<{ role: UserRole; count: string }>();

    const usersByRole = roleCountsRaw.map((r) => ({
      role: r.role,
      count: Number(r.count),
    }));

    return {
      total_users: totalUsers,
      users_by_role: usersByRole,
      total_categories: totalCategories,
      total_quizzes: totalQuizzes,
      published_quizzes: publishedQuizzes,
      total_questions: totalQuestions,
      total_attempts: submitted.length,
      flagged_attempts: flaggedAttempts,
      average_platform_score: avgScore,
      total_audit_logs: totalAuditLogs,
    };
  }

  async listUsers(params: {
    search?: string;
    role?: UserRole;
    page?: number;
    limit?: number;
  }) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const skip = (page - 1) * limit;

    const qb = this.userRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.assignedCategories', 'assignedCategories')
      .select([
        'u.user_id',
        'u.full_name',
        'u.email',
        'u.role',
        'u.department',
        'u.avatar_color',
        'u.created_at',
        'assignedCategories.category_id',
        'assignedCategories.name',
        'assignedCategories.icon',
      ]);

    if (params.search?.trim()) {
      qb.andWhere('(u.full_name ILIKE :s OR u.email ILIKE :s)', {
        s: `%${params.search.trim()}%`,
      });
    }

    if (params.role) {
      qb.andWhere('u.role = :role', { role: params.role });
    }

    qb.orderBy('u.created_at', 'DESC').skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async updateUserRole(targetUserId: string, newRole: UserRole, actor: User) {
    if (targetUserId === actor.user_id && newRole !== UserRole.ADMIN) {
      throw new BadRequestException(
        'You cannot demote your own active Admin account.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const targetUser = await manager.findOne(User, {
        where: { user_id: targetUserId },
        relations: ['assignedCategories'],
      });
      if (!targetUser) {
        throw new NotFoundException(`User ${targetUserId} not found`);
      }

      const previousRole = targetUser.role;
      targetUser.role = newRole;
      if (newRole !== UserRole.INSTRUCTOR) {
        targetUser.assignedCategories = [];
      }
      const saved = await manager.save(User, targetUser);

      await manager.save(
        AuditLog,
        manager.create(AuditLog, {
          user_id: actor.user_id,
          action_type: AuditActionType.ROLE_UPDATED,
          metadata: {
            target_user_id: saved.user_id,
            target_email: saved.email,
            previous_role: previousRole,
            new_role: newRole,
          },
        }),
      );

      return {
        user_id: saved.user_id,
        full_name: saved.full_name,
        email: saved.email,
        role: saved.role,
        created_at: saved.created_at,
      };
    });
  }

  async updateUserPassword(
    targetUserId: string,
    newPassword: string,
    actor: User,
  ) {
    if (targetUserId === actor.user_id) {
      throw new BadRequestException(
        'You cannot change your own password here. Please use Account Settings instead.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const targetUser = await manager.findOne(User, {
        where: { user_id: targetUserId },
      });
      if (!targetUser) {
        throw new NotFoundException(`User ${targetUserId} not found`);
      }

      targetUser.password_hash = await bcrypt.hash(newPassword, 10);
      await manager.save(User, targetUser);

      await manager.save(
        AuditLog,
        manager.create(AuditLog, {
          user_id: actor.user_id,
          action_type: AuditActionType.PASSWORD_UPDATED,
          metadata: {
            target_user_id: targetUser.user_id,
            target_email: targetUser.email,
            reset_by_admin: true,
          },
        }),
      );

      return {
        updated: true,
        user_id: targetUser.user_id,
        email: targetUser.email,
      };
    });
  }

  async allotInstructorCourses(
    targetUserId: string,
    categoryIds: string[],
    actor: User,
  ) {
    const rawMax = Number(actor?.preferences?.maxCoursesPerInstructor);
    const maxCourses =
      Number.isFinite(rawMax) && rawMax >= 1 && rawMax <= 3
        ? Math.round(rawMax)
        : 2;

    const uniqueIds = [...new Set(categoryIds)];
    if (uniqueIds.length > maxCourses) {
      throw new BadRequestException(
        `An instructor can be assigned a maximum of ${maxCourses} course(s).`,
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const targetUser = await manager.findOne(User, {
        where: { user_id: targetUserId },
        relations: ['assignedCategories'],
      });
      if (!targetUser) {
        throw new NotFoundException(`User ${targetUserId} not found`);
      }

      if (targetUser.role !== UserRole.INSTRUCTOR) {
        throw new BadRequestException(
          'Courses can only be allotted to users with the INSTRUCTOR role.',
        );
      }

      let categories: Category[] = [];
      if (uniqueIds.length > 0) {
        categories = await manager.find(Category, {
          where: { category_id: In(uniqueIds) },
        });
        if (categories.length !== uniqueIds.length) {
          throw new NotFoundException(
            'One or more selected categories do not exist.',
          );
        }
      }

      targetUser.assignedCategories = categories;
      const saved = await manager.save(User, targetUser);

      // Automatically transfer quizzes and questions in these allotted categories
      // whose current owner is NOT assigned to that category.
      let transferredQuizzes = 0;
      let transferredQuestions = 0;
      for (const cat of categories) {
        const assignedInstructors = await manager
          .createQueryBuilder(User, 'u')
          .innerJoin(
            'u.assignedCategories',
            'cat',
            'cat.category_id = :categoryId',
            { categoryId: cat.category_id },
          )
          .where('u.role = :role', { role: UserRole.INSTRUCTOR })
          .select(['u.user_id'])
          .getMany();

        const authorizedIds = new Set(
          assignedInstructors.map((u) => u.user_id),
        );
        authorizedIds.add(saved.user_id);
        const authorizedList = [...authorizedIds];

        const [quizUpdateRes, questionUpdateRes] = await Promise.all([
          manager.update(
            Quiz,
            {
              category_id: cat.category_id,
              instructor_id: Not(In(authorizedList)),
            },
            { instructor_id: saved.user_id },
          ),
          manager.update(
            Question,
            {
              category_id: cat.category_id,
              instructor_id: Not(In(authorizedList)),
            },
            { instructor_id: saved.user_id },
          ),
        ]);

        transferredQuizzes += quizUpdateRes.affected ?? 0;
        transferredQuestions += questionUpdateRes.affected ?? 0;
      }

      await manager.save(
        AuditLog,
        manager.create(AuditLog, {
          user_id: actor.user_id,
          action_type: AuditActionType.ROLE_UPDATED,
          metadata: {
            event: 'INSTRUCTOR_COURSES_ALLOTTED',
            target_user_id: saved.user_id,
            target_email: saved.email,
            category_ids: categories.map((c) => c.category_id),
            category_names: categories.map((c) => c.name),
            transferred_quizzes: transferredQuizzes,
            transferred_questions: transferredQuestions,
          },
        }),
      );

      return {
        user_id: saved.user_id,
        full_name: saved.full_name,
        email: saved.email,
        role: saved.role,
        created_at: saved.created_at,
        assignedCategories: categories.map((c) => ({
          category_id: c.category_id,
          name: c.name,
          icon: c.icon,
        })),
      };
    });
  }

  async getAuditLogs(query: QueryAuditLogsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const qb = this.auditRepo
      .createQueryBuilder('log')
      .leftJoin('log.user', 'user')
      .addSelect(['user.user_id', 'user.full_name', 'user.email', 'user.role'])
      .leftJoin('log.attempt', 'attempt')
      .addSelect([
        'attempt.attempt_id',
        'attempt.status',
        'attempt.violation_count',
      ])
      .leftJoin('attempt.quiz', 'quiz')
      .addSelect(['quiz.quiz_id', 'quiz.title']);

    if (query.actionType) {
      qb.andWhere('log.action_type = :actionType', {
        actionType: query.actionType,
      });
    }

    if (query.userId) {
      qb.andWhere('log.user_id = :userId', { userId: query.userId });
    }

    if (query.search?.trim()) {
      qb.andWhere(
        '(user.full_name ILIKE :search OR user.email ILIKE :search OR quiz.title ILIKE :search)',
        { search: `%${query.search.trim()}%` },
      );
    }

    qb.orderBy('log.created_at', 'DESC').skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  private escapeCsv(value: unknown): string {
    const str = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  async exportUsersCsv(): Promise<string> {
    const users = await this.userRepo.find({
      relations: ['assignedCategories'],
      order: { created_at: 'DESC' },
    });

    const header = [
      'user_id',
      'full_name',
      'email',
      'role',
      'department',
      'assigned_courses',
      'created_at',
    ].join(',');

    const rows = users.map((u) =>
      [
        u.user_id,
        u.full_name,
        u.email,
        u.role,
        u.department ?? '',
        (u.assignedCategories ?? []).map((c) => c.name).join('; '),
        u.created_at ? new Date(u.created_at).toISOString() : '',
      ]
        .map((cell) => this.escapeCsv(cell))
        .join(','),
    );

    return [header, ...rows].join('\r\n');
  }

  async exportAuditLogsCsv(): Promise<string> {
    const logs = await this.auditRepo
      .createQueryBuilder('log')
      .leftJoin('log.user', 'user')
      .addSelect(['user.user_id', 'user.full_name', 'user.email', 'user.role'])
      .leftJoin('log.attempt', 'attempt')
      .addSelect(['attempt.attempt_id'])
      .leftJoin('attempt.quiz', 'quiz')
      .addSelect(['quiz.quiz_id', 'quiz.title'])
      .orderBy('log.created_at', 'DESC')
      .take(5000)
      .getMany();

    const header = [
      'log_id',
      'action_type',
      'actor_name',
      'actor_email',
      'actor_role',
      'quiz_title',
      'metadata',
      'created_at',
    ].join(',');

    const rows = logs.map((log) =>
      [
        log.log_id,
        log.action_type,
        log.user?.full_name ?? '',
        log.user?.email ?? '',
        log.user?.role ?? '',
        log.attempt?.quiz?.title ?? '',
        log.metadata ? JSON.stringify(log.metadata) : '',
        log.created_at ? new Date(log.created_at).toISOString() : '',
      ]
        .map((cell) => this.escapeCsv(cell))
        .join(','),
    );

    return [header, ...rows].join('\r\n');
  }
}
