import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, In, Repository } from 'typeorm';
import { AiService } from '../ai/ai.service';
import { AuditActionType, UserRole } from '../common/enums';
import { AttemptAnswer } from '../entities/attempt-answer.entity';
import { AuditLog } from '../entities/audit-log.entity';
import { Question } from '../entities/question.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { User } from '../entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

export interface AssignedCategorySummary {
  category_id: string;
  name: string;
  icon: string;
  description: string;
}

export interface SafeUser {
  user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  department: string | null;
  bio: string | null;
  avatar_color: string;
  preferences: Record<string, unknown>;
  created_at: Date;
  assignedCategories?: AssignedCategorySummary[];
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(AuditLog)
    private readonly auditLogRepo: Repository<AuditLog>,
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
    private readonly aiService: AiService,
  ) {}

  private toSafeUser(user: User): SafeUser {
    return {
      user_id: user.user_id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      department: user.department ?? null,
      bio: user.bio ?? null,
      avatar_color: user.avatar_color || 'indigo',
      preferences: user.preferences ?? {},
      created_at: user.created_at,
      assignedCategories: (user.assignedCategories ?? []).map((c) => ({
        category_id: c.category_id,
        name: c.name,
        icon: c.icon,
        description: c.description,
      })),
    };
  }

  private signToken(user: User): string {
    return this.jwtService.sign({
      sub: user.user_id,
      email: user.email,
      role: user.role,
    });
  }

  async register(dto: RegisterDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.userRepo
      .createQueryBuilder('user')
      .where('LOWER(user.email) = :email', { email: normalizedEmail })
      .getOne();

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const password_hash = await bcrypt.hash(dto.password, 10);
    const user = this.userRepo.create({
      full_name: dto.full_name.trim(),
      email: normalizedEmail,
      password_hash,
      role: dto.role ?? UserRole.STUDENT,
    });

    const saved = await this.userRepo.save(user);

    await this.auditLogRepo.save(
      this.auditLogRepo.create({
        user_id: saved.user_id,
        action_type: AuditActionType.LOGIN,
        metadata: { event: 'REGISTER_AND_LOGIN', role: saved.role },
      }),
    );

    return {
      access_token: this.signToken(saved),
      user: this.toSafeUser(saved),
    };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userRepo
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.assignedCategories', 'assignedCategories')
      .addSelect('user.password_hash')
      .where('LOWER(user.email) = :email', { email: normalizedEmail })
      .getOne();

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.password_hash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.auditLogRepo.save(
      this.auditLogRepo.create({
        user_id: user.user_id,
        action_type: AuditActionType.LOGIN,
        metadata: { email: user.email, role: user.role },
      }),
    );

    return {
      access_token: this.signToken(user),
      user: this.toSafeUser(user),
    };
  }

  async getProfile(userId: string): Promise<SafeUser> {
    const user = await this.userRepo.findOne({
      where: { user_id: userId },
      relations: ['assignedCategories'],
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return this.toSafeUser(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<SafeUser> {
    const user = await this.userRepo.findOne({
      where: { user_id: userId },
      relations: ['assignedCategories'],
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (dto.full_name !== undefined) {
      user.full_name = dto.full_name.trim();
    }

    if (dto.email !== undefined) {
      const normalizedEmail = dto.email.trim().toLowerCase();
      if (normalizedEmail !== user.email.toLowerCase()) {
        const duplicate = await this.userRepo
          .createQueryBuilder('user')
          .where('LOWER(user.email) = :email', { email: normalizedEmail })
          .getOne();
        if (duplicate && duplicate.user_id !== userId) {
          throw new ConflictException(
            'An account with this email already exists',
          );
        }
        user.email = normalizedEmail;
      }
    }

    if (dto.department !== undefined) {
      user.department = dto.department ? dto.department.trim() : null;
    }

    if (dto.bio !== undefined) {
      user.bio = dto.bio ? dto.bio.trim() : null;
    }

    if (dto.avatar_color !== undefined) {
      user.avatar_color = dto.avatar_color;
    }

    if (dto.preferences !== undefined && typeof dto.preferences === 'object') {
      user.preferences = {
        ...(user.preferences ?? {}),
        ...dto.preferences,
      };
    }

    const saved = await this.userRepo.save(user);
    return this.toSafeUser(saved);
  }

  async changeOwnPassword(userId: string, dto: ChangePasswordDto) {
    const currentPassword = dto.currentPassword ?? dto.current_password;
    const newPassword = dto.newPassword ?? dto.new_password;

    if (!currentPassword || !newPassword || newPassword.length < 6) {
      throw new BadRequestException(
        'Current password and a new password (minimum 6 characters) are required.',
      );
    }

    const user = await this.userRepo
      .createQueryBuilder('user')
      .addSelect('user.password_hash')
      .where('user.user_id = :userId', { userId })
      .getOne();

    if (!user) {
      throw new NotFoundException('User account not found');
    }

    if (user.role === UserRole.INSTRUCTOR) {
      throw new ForbiddenException(
        'Instructor passwords are managed by Administrators. Please request an Admin to update your password.',
      );
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    user.password_hash = await bcrypt.hash(newPassword, 10);
    await this.userRepo.save(user);

    await this.auditLogRepo.save(
      this.auditLogRepo.create({
        user_id: user.user_id,
        action_type: AuditActionType.PASSWORD_UPDATED,
        metadata: {
          self_service: true,
          role: user.role,
          email: user.email,
        },
      }),
    );

    return {
      updated: true,
      message: 'Password updated successfully',
    };
  }

  async getMyActivity(userId: string) {
    return this.auditLogRepo
      .createQueryBuilder('log')
      .leftJoin('log.attempt', 'attempt')
      .addSelect([
        'attempt.attempt_id',
        'attempt.quiz_id',
        'attempt.status',
        'attempt.percentage',
      ])
      .leftJoin('attempt.quiz', 'quiz')
      .addSelect(['quiz.quiz_id', 'quiz.title', 'quiz.mode'])
      .where('log.user_id = :userId', { userId })
      .orderBy('log.created_at', 'DESC')
      .take(5)
      .getMany();
  }

  async deleteStudentAccount(userId: string) {
    return this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, { where: { user_id: userId } });
      if (!user) {
        throw new NotFoundException('User account not found');
      }
      if (user.role !== UserRole.STUDENT) {
        throw new ForbiddenException(
          'Only student accounts can self-delete all student assessment data.',
        );
      }

      const attempts = await manager.find(QuizAttempt, {
        where: { student_id: userId },
        select: ['attempt_id'],
      });
      const attemptIds = attempts.map((a) => a.attempt_id);

      let affectedQuestionIds: string[] = [];
      if (attemptIds.length > 0) {
        const answers = await manager.find(AttemptAnswer, {
          where: { attempt_id: In(attemptIds) },
          select: ['question_id'],
        });
        affectedQuestionIds = [...new Set(answers.map((a) => a.question_id))];

        await manager.delete(AuditLog, { attempt_id: In(attemptIds) });
        await manager.delete(AttemptAnswer, { attempt_id: In(attemptIds) });
        await manager.delete(QuizAttempt, { student_id: userId });
      }

      await manager.delete(AuditLog, { user_id: userId });
      await manager.delete(User, { user_id: userId });

      if (affectedQuestionIds.length > 0) {
        const remainingRows = await manager
          .getRepository(AttemptAnswer)
          .createQueryBuilder('aa')
          .select('aa.question_id', 'question_id')
          .where('aa.question_id IN (:...ids)', { ids: affectedQuestionIds })
          .groupBy('aa.question_id')
          .getRawMany<{ question_id: string }>();

        const remainingSet = new Set(remainingRows.map((r) => r.question_id));
        const noRemaining = affectedQuestionIds.filter(
          (id) => !remainingSet.has(id),
        );
        if (noRemaining.length > 0) {
          await manager.update(
            Question,
            { question_id: In(noRemaining) },
            { ai_predicted_difficulty: null, ai_confidence: null },
          );
        }
        if (remainingSet.size > 0) {
          await this.aiService.recalibrateQuestions([...remainingSet], manager);
        }
      }

      return {
        deleted: true,
        user_id: userId,
        deleted_attempts: attemptIds.length,
      };
    });
  }
}
