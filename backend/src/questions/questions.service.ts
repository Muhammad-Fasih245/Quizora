import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { UserRole } from '../common/enums';
import { Category } from '../entities/category.entity';
import { QuestionOption } from '../entities/question-option.entity';
import { Question } from '../entities/question.entity';
import { User } from '../entities/user.entity';
import { CreateQuestionDto } from './dto/create-question.dto';
import { QueryQuestionsDto } from './dto/query-questions.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';

@Injectable()
export class QuestionsService {
  constructor(
    @InjectRepository(Question)
    private readonly questionRepo: Repository<Question>,
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    private readonly dataSource: DataSource,
  ) {}

  private sanitizeForRole(question: Question, role: UserRole) {
    if (role !== UserRole.STUDENT) {
      return question;
    }

    return {
      question_id: question.question_id,
      category_id: question.category_id,
      instructor_id: question.instructor_id,
      question_text: question.question_text,
      image_url: question.image_url,
      declared_difficulty: question.declared_difficulty,
      ai_predicted_difficulty: question.ai_predicted_difficulty,
      ai_confidence: question.ai_confidence,
      marks: question.marks,
      category: question.category,
      options: (question.options ?? []).map((opt) => ({
        option_id: opt.option_id,
        question_id: opt.question_id,
        option_text: opt.option_text,
      })),
    };
  }

  async findAll(query: QueryQuestionsDto, userOrRole: User | UserRole) {
    const userRole =
      typeof userOrRole === 'string' ? userOrRole : userOrRole.role;
    const instructorUser =
      typeof userOrRole === 'string' ? undefined : userOrRole;
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const qb = this.questionRepo
      .createQueryBuilder('q')
      .leftJoinAndSelect('q.category', 'category')
      .leftJoinAndSelect('q.options', 'options')
      .leftJoin('q.instructor', 'instructor')
      .addSelect(['instructor.user_id', 'instructor.full_name']);

    if (userRole === UserRole.INSTRUCTOR && instructorUser) {
      const assignedIds = (instructorUser.assignedCategories ?? []).map(
        (c) => c.category_id,
      );
      if (assignedIds.length === 0) {
        return {
          items: [],
          total: 0,
          page,
          limit,
          totalPages: 1,
        };
      }
      qb.andWhere('q.category_id IN (:...assignedIds)', { assignedIds });
      if (query.onlyMine === 'true') {
        qb.andWhere('q.instructor_id = :instructorId', {
          instructorId: instructorUser.user_id,
        });
      }
    }

    if (query.search?.trim()) {
      qb.andWhere(
        '(q.question_text ILIKE :search OR category.name ILIKE :search)',
        { search: `%${query.search.trim()}%` },
      );
    }

    if (query.categoryId) {
      qb.andWhere('q.category_id = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    if (query.difficulty) {
      qb.andWhere('q.declared_difficulty = :difficulty', {
        difficulty: query.difficulty,
      });
    }

    switch (query.sortBy) {
      case 'difficulty':
        qb.orderBy('q.declared_difficulty', 'ASC');
        break;
      case 'marks':
        qb.orderBy('q.marks', 'DESC');
        break;
      case 'ai_confidence':
        qb.orderBy('q.ai_confidence', 'DESC', 'NULLS LAST');
        break;
      default:
        qb.orderBy('q.question_text', 'ASC');
        break;
    }

    qb.skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();
    const sanitized = items.map((q) => this.sanitizeForRole(q, userRole));

    return {
      items: sanitized,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  private assertInstructorCourseAccess(categoryId: string, user?: User) {
    if (user?.role === UserRole.INSTRUCTOR) {
      const assignedIds = new Set(
        (user.assignedCategories ?? []).map((c) => c.category_id),
      );
      if (!assignedIds.has(categoryId)) {
        throw new ForbiddenException(
          'You can only manage questions in courses allotted to you.',
        );
      }
    }
  }

  async findOne(id: string, userOrRole: User | UserRole) {
    const userRole =
      typeof userOrRole === 'string' ? userOrRole : userOrRole.role;
    const instructorUser =
      typeof userOrRole === 'string' ? undefined : userOrRole;
    const question = await this.questionRepo.findOne({
      where: { question_id: id },
      relations: ['category', 'options'],
    });

    if (!question) {
      throw new NotFoundException(`Question ${id} not found`);
    }

    this.assertInstructorCourseAccess(question.category_id, instructorUser);

    return this.sanitizeForRole(question, userRole);
  }

  async create(dto: CreateQuestionDto, user: User) {
    this.assertInstructorCourseAccess(dto.category_id, user);
    const category = await this.categoryRepo.findOne({
      where: { category_id: dto.category_id },
    });
    if (!category) {
      throw new NotFoundException(`Category ${dto.category_id} not found`);
    }

    const correctCount = dto.options.filter((o) => o.is_correct).length;
    if (correctCount === 0) {
      throw new BadRequestException(
        'At least one option must be marked as correct.',
      );
    }

    const savedId = await this.dataSource.transaction(async (manager) => {
      const question = manager.create(Question, {
        category_id: dto.category_id,
        instructor_id: user.user_id,
        question_text: dto.question_text.trim(),
        image_url: dto.image_url?.trim() || null,
        declared_difficulty: dto.declared_difficulty,
        marks: dto.marks ?? 1,
        explanation: dto.explanation?.trim() ?? '',
      });

      const savedQuestion = await manager.save(Question, question);

      const options = dto.options.map((opt) =>
        manager.create(QuestionOption, {
          question_id: savedQuestion.question_id,
          option_text: opt.option_text.trim(),
          is_correct: opt.is_correct,
        }),
      );
      await manager.save(QuestionOption, options);

      return savedQuestion.question_id;
    });

    return this.findOne(savedId, user.role);
  }

  async update(id: string, dto: UpdateQuestionDto, user: User) {
    const question = await this.questionRepo.findOne({
      where: { question_id: id },
      relations: ['options'],
    });

    if (!question) {
      throw new NotFoundException(`Question ${id} not found`);
    }

    if (
      user.role !== UserRole.ADMIN &&
      question.instructor_id !== user.user_id
    ) {
      throw new ForbiddenException(
        'You can only edit questions you created.',
      );
    }

    this.assertInstructorCourseAccess(question.category_id, user);
    if (dto.category_id) {
      this.assertInstructorCourseAccess(dto.category_id, user);
    }

    if (dto.category_id) {
      const category = await this.categoryRepo.findOne({
        where: { category_id: dto.category_id },
      });
      if (!category) {
        throw new NotFoundException(`Category ${dto.category_id} not found`);
      }
    }

    if (dto.options) {
      const correctCount = dto.options.filter((o) => o.is_correct).length;
      if (correctCount === 0) {
        throw new BadRequestException(
          'At least one option must be marked as correct.',
        );
      }
    }

    await this.dataSource.transaction(async (manager) => {
      if (dto.category_id !== undefined) question.category_id = dto.category_id;
      if (dto.question_text !== undefined) {
        question.question_text = dto.question_text.trim();
      }
      if (dto.image_url !== undefined) {
        question.image_url = dto.image_url?.trim() || null;
      }
      if (dto.declared_difficulty !== undefined) {
        question.declared_difficulty = dto.declared_difficulty;
      }
      if (dto.marks !== undefined) question.marks = dto.marks;
      if (dto.explanation !== undefined) {
        question.explanation = dto.explanation.trim();
      }

      await manager.save(Question, question);

      if (dto.options) {
        await manager.delete(QuestionOption, { question_id: id });
        const newOptions = dto.options.map((opt) =>
          manager.create(QuestionOption, {
            question_id: id,
            option_text: opt.option_text.trim(),
            is_correct: opt.is_correct,
          }),
        );
        await manager.save(QuestionOption, newOptions);
      }
    });

    return this.findOne(id, user.role);
  }

  async acceptAiDifficulty(id: string, user: User) {
    const question = await this.questionRepo.findOne({
      where: { question_id: id },
      relations: ['category'],
    });

    if (!question) {
      throw new NotFoundException(`Question ${id} not found`);
    }

    this.assertInstructorCourseAccess(question.category_id, user);

    if (!question.ai_predicted_difficulty) {
      throw new BadRequestException(
        'No AI predicted difficulty available for this question yet. Run AI recalibration first.',
      );
    }

    question.declared_difficulty = question.ai_predicted_difficulty;
    await this.questionRepo.save(question);

    return this.findOne(id, user);
  }

  async remove(id: string, user: User) {
    const question = await this.questionRepo.findOne({
      where: { question_id: id },
    });

    if (!question) {
      throw new NotFoundException(`Question ${id} not found`);
    }

    if (
      user.role !== UserRole.ADMIN &&
      question.instructor_id !== user.user_id
    ) {
      throw new ForbiddenException(
        'You can only delete questions you created.',
      );
    }

    this.assertInstructorCourseAccess(question.category_id, user);

    await this.questionRepo.remove(question);
    return { deleted: true, question_id: id };
  }
}
