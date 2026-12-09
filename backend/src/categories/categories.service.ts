import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../common/enums';
import { Category } from '../entities/category.entity';
import { Question } from '../entities/question.entity';
import { Quiz } from '../entities/quiz.entity';
import { User } from '../entities/user.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Quiz)
    private readonly quizRepo: Repository<Quiz>,
    @InjectRepository(Question)
    private readonly questionRepo: Repository<Question>,
  ) {}

  async findAll(user?: User) {
    const qb = this.categoryRepo
      .createQueryBuilder('c')
      .leftJoin('c.creator', 'creator')
      .addSelect(['creator.user_id', 'creator.full_name'])
      .loadRelationCountAndMap('c.quiz_count', 'c.quizzes')
      .loadRelationCountAndMap('c.question_count', 'c.questions');

    if (user?.role === UserRole.INSTRUCTOR) {
      const assignedIds = (user.assignedCategories ?? []).map((c) => c.category_id);
      if (assignedIds.length === 0) {
        return [];
      }
      qb.where('c.category_id IN (:...assignedIds)', { assignedIds });
    }

    return qb.orderBy('c.name', 'ASC').getMany();
  }

  private assertInstructorAssigned(categoryId: string, user?: User) {
    if (user?.role === UserRole.INSTRUCTOR) {
      const assignedIds = new Set(
        (user.assignedCategories ?? []).map((c) => c.category_id),
      );
      if (!assignedIds.has(categoryId)) {
        throw new ForbiddenException(
          'You do not have access to this course. Contact an administrator to assign it.',
        );
      }
    }
  }

  async findOne(id: string, user?: User) {
    this.assertInstructorAssigned(id, user);
    const category = await this.categoryRepo.findOne({
      where: { category_id: id },
      relations: ['creator'],
    });
    if (!category) {
      throw new NotFoundException(`Category ${id} not found`);
    }
    return category;
  }

  async create(dto: CreateCategoryDto, user: User) {
    if (user.role === UserRole.INSTRUCTOR) {
      throw new ForbiddenException(
        'Only administrators can create new courses/categories',
      );
    }
    const trimmedName = dto.name.trim();
    const existing = await this.categoryRepo.findOne({
      where: { name: trimmedName },
    });
    if (existing) {
      throw new ConflictException(`Category "${trimmedName}" already exists`);
    }

    const category = this.categoryRepo.create({
      name: trimmedName,
      description: dto.description?.trim() ?? '',
      icon: dto.icon?.trim() || 'BookOpen',
      created_by: user.user_id,
    });

    return this.categoryRepo.save(category);
  }

  async update(id: string, dto: UpdateCategoryDto, user?: User) {
    this.assertInstructorAssigned(id, user);
    const category = await this.categoryRepo.findOne({
      where: { category_id: id },
    });
    if (!category) {
      throw new NotFoundException(`Category ${id} not found`);
    }

    if (dto.name !== undefined) {
      const trimmed = dto.name.trim();
      const duplicate = await this.categoryRepo.findOne({
        where: { name: trimmed },
      });
      if (duplicate && duplicate.category_id !== id) {
        throw new ConflictException(`Category "${trimmed}" already exists`);
      }
      category.name = trimmed;
    }

    if (dto.description !== undefined) {
      category.description = dto.description.trim();
    }
    if (dto.icon !== undefined) {
      category.icon = dto.icon.trim() || 'BookOpen';
    }

    return this.categoryRepo.save(category);
  }

  async remove(id: string, user?: User) {
    this.assertInstructorAssigned(id, user);
    const category = await this.categoryRepo.findOne({
      where: { category_id: id },
    });
    if (!category) {
      throw new NotFoundException(`Category ${id} not found`);
    }

    const [quizCount, questionCount] = await Promise.all([
      this.quizRepo.count({ where: { category_id: id } }),
      this.questionRepo.count({ where: { category_id: id } }),
    ]);

    if (quizCount > 0 || questionCount > 0) {
      throw new ConflictException(
        `Cannot delete category while it has ${quizCount} quiz(zes) and ${questionCount} question(s).`,
      );
    }

    await this.categoryRepo.remove(category);
    return { deleted: true, category_id: id };
  }
}
