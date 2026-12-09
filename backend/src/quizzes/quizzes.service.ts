import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AttemptStatus, UserRole } from '../common/enums';
import { Category } from '../entities/category.entity';
import { Question } from '../entities/question.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { Quiz } from '../entities/quiz.entity';
import { User } from '../entities/user.entity';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { QueryQuizzesDto } from './dto/query-quizzes.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';

const FLAGGED_ATTEMPT_STATUSES = [
  AttemptStatus.FLAGGED,
  AttemptStatus.FLAGGED_FOR_INSTRUCTOR,
  AttemptStatus.ESCALATED_TO_ADMIN,
  AttemptStatus.INVALIDATED,
];

@Injectable()
export class QuizzesService {
  constructor(
    @InjectRepository(Quiz)
    private readonly quizRepo: Repository<Quiz>,
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Question)
    private readonly questionRepo: Repository<Question>,
    @InjectRepository(QuizAttempt)
    private readonly attemptRepo: Repository<QuizAttempt>,
  ) {}

  private assertInstructorAssignedCourse(categoryId: string, user?: User) {
    if (user?.role === UserRole.INSTRUCTOR) {
      const assignedIds = new Set(
        (user.assignedCategories ?? []).map((c) => c.category_id),
      );
      if (!assignedIds.has(categoryId)) {
        throw new ForbiddenException(
          'You can only manage quizzes in courses allotted to you.',
        );
      }
    }
  }

  private parseDeadlineInput(
    raw: string | null | undefined,
    existingDeadline?: Date | null,
  ): Date | null {
    if (raw === null || raw === undefined || raw === '') {
      return null;
    }

    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid end deadline timestamp.');
    }

    const existingMs = existingDeadline
      ? new Date(existingDeadline).getTime()
      : null;
    if (existingMs !== parsed.getTime() && parsed.getTime() <= Date.now()) {
      throw new BadRequestException(
        'End deadline must be set to a future date and time.',
      );
    }

    return parsed;
  }

  async findManaged(query: QueryQuizzesDto, user: User) {
    const result = await this.findAll(query, user);
    const quizIds = result.items.map((q) => q.quiz_id);

    const statsMap = new Map<
      string,
      { attemptCount: number; uniqueStudentCount: number }
    >();

    if (quizIds.length > 0) {
      const rows = await this.attemptRepo
        .createQueryBuilder('attempt')
        .select('attempt.quiz_id', 'quiz_id')
        .addSelect('COUNT(attempt.attempt_id)', 'attempt_count')
        .addSelect('COUNT(DISTINCT attempt.student_id)', 'unique_student_count')
        .where('attempt.quiz_id IN (:...quizIds)', { quizIds })
        .andWhere(
          '(attempt.submitted_at IS NOT NULL OR attempt.status IN (:...flaggedStatuses))',
          { flaggedStatuses: FLAGGED_ATTEMPT_STATUSES },
        )
        .groupBy('attempt.quiz_id')
        .getRawMany<{
          quiz_id: string;
          attempt_count: string;
          unique_student_count: string;
        }>();

      for (const row of rows) {
        statsMap.set(row.quiz_id, {
          attemptCount: Number(row.attempt_count),
          uniqueStudentCount: Number(row.unique_student_count),
        });
      }
    }

    return {
      ...result,
      items: result.items.map((quiz) => {
        const stats = statsMap.get(quiz.quiz_id);
        return {
          ...quiz,
          attemptCount: stats?.attemptCount ?? 0,
          uniqueStudentCount: stats?.uniqueStudentCount ?? 0,
        };
      }),
    };
  }

  async findAll(query: QueryQuizzesDto, user: User) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 9;
    const skip = (page - 1) * limit;

    const qb = this.quizRepo
      .createQueryBuilder('quiz')
      .leftJoinAndSelect('quiz.category', 'category')
      .leftJoin('quiz.instructor', 'instructor')
      .addSelect(['instructor.user_id', 'instructor.full_name']);

    if (user.role === UserRole.STUDENT || query.publishedOnly === 'true') {
      qb.andWhere('quiz.is_published = :published', { published: true });
    }

    if (user.role === UserRole.INSTRUCTOR) {
      qb.andWhere('quiz.instructor_id = :instructorId', {
        instructorId: user.user_id,
      });
    }

    if (query.search?.trim()) {
      qb.andWhere(
        '(quiz.title ILIKE :search OR quiz.description ILIKE :search OR category.name ILIKE :search)',
        { search: `%${query.search.trim()}%` },
      );
    }

    if (query.categoryId) {
      qb.andWhere('quiz.category_id = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    if (query.mode) {
      qb.andWhere('quiz.mode = :mode', { mode: query.mode });
    }

    switch (query.sortBy) {
      case 'oldest':
        qb.orderBy('quiz.created_at', 'ASC');
        break;
      case 'title':
        qb.orderBy('quiz.title', 'ASC');
        break;
      case 'duration':
        qb.orderBy('quiz.duration_minutes', 'ASC');
        break;
      case 'passing_score':
        qb.orderBy('quiz.passing_score', 'DESC');
        break;
      default:
        qb.orderBy('quiz.created_at', 'DESC');
        break;
    }

    qb.skip(skip).take(limit);

    const [quizzes, total] = await qb.getManyAndCount();

    const categoryIds = [...new Set(quizzes.map((q) => q.category_id))];
    const questionCountMap = new Map<string, number>();

    if (categoryIds.length > 0) {
      const counts = await this.questionRepo
        .createQueryBuilder('question')
        .select('question.category_id', 'category_id')
        .addSelect('COUNT(*)', 'cnt')
        .where('question.category_id IN (:...categoryIds)', { categoryIds })
        .groupBy('question.category_id')
        .getRawMany<{ category_id: string; cnt: string }>();

      for (const row of counts) {
        questionCountMap.set(row.category_id, Number(row.cnt));
      }
    }

    const items = quizzes.map((quiz) => ({
      ...quiz,
      available_questions: questionCountMap.get(quiz.category_id) ?? 0,
    }));

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async findOne(id: string, user: User) {
    const quiz = await this.quizRepo
      .createQueryBuilder('quiz')
      .leftJoinAndSelect('quiz.category', 'category')
      .leftJoin('quiz.instructor', 'instructor')
      .addSelect(['instructor.user_id', 'instructor.full_name'])
      .where('quiz.quiz_id = :id', { id })
      .getOne();

    if (!quiz) {
      throw new NotFoundException(`Quiz ${id} not found`);
    }

    if (user.role === UserRole.STUDENT && !quiz.is_published) {
      throw new ForbiddenException('This quiz is not published yet.');
    }

    if (
      user.role === UserRole.INSTRUCTOR &&
      quiz.instructor_id !== user.user_id
    ) {
      throw new ForbiddenException('You can only access quizzes you created.');
    }

    const available_questions = await this.questionRepo.count({
      where: { category_id: quiz.category_id },
    });

    return { ...quiz, available_questions };
  }

  async previewQuiz(id: string, user: User) {
    const quiz = await this.findOne(id, user);
    const candidates = await this.questionRepo.find({
      where: { category_id: quiz.category_id },
      relations: ['options'],
      order: { declared_difficulty: 'ASC', question_text: 'ASC' },
      take: quiz.total_questions * 2,
    });

    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();
    const questions = [];
    for (const q of candidates) {
      const textKey = (q.question_text ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
      if (seenIds.has(q.question_id) || (textKey && seenTexts.has(textKey))) {
        continue;
      }
      seenIds.add(q.question_id);
      if (textKey) seenTexts.add(textKey);
      questions.push(q);
      if (questions.length >= quiz.total_questions) break;
    }

    return {
      quiz,
      available_questions: quiz.available_questions,
      questions,
    };
  }

  async create(dto: CreateQuizDto, user: User) {
    this.assertInstructorAssignedCourse(dto.category_id, user);
    const category = await this.categoryRepo.findOne({
      where: { category_id: dto.category_id },
    });
    if (!category) {
      throw new NotFoundException(`Category ${dto.category_id} not found`);
    }

    if (dto.is_published) {
      const available = await this.questionRepo.count({
        where: { category_id: dto.category_id },
      });
      if (available === 0) {
        throw new BadRequestException(
          'Cannot publish a quiz whose category has no questions yet.',
        );
      }
    }

    const quiz = this.quizRepo.create({
      category_id: dto.category_id,
      instructor_id: user.user_id,
      title: dto.title.trim(),
      description: dto.description?.trim() ?? '',
      mode: dto.mode,
      duration_minutes: dto.duration_minutes,
      total_questions: dto.total_questions,
      passing_score: dto.passing_score,
      is_published: dto.is_published ?? false,
      deadline_at:
        dto.deadline_at !== undefined
          ? this.parseDeadlineInput(dto.deadline_at)
          : null,
    });

    const saved = await this.quizRepo.save(quiz);
    return this.findOne(saved.quiz_id, user);
  }

  async update(id: string, dto: UpdateQuizDto, user: User) {
    const quiz = await this.quizRepo.findOne({ where: { quiz_id: id } });
    if (!quiz) {
      throw new NotFoundException(`Quiz ${id} not found`);
    }

    if (user.role !== UserRole.ADMIN && quiz.instructor_id !== user.user_id) {
      throw new ForbiddenException('You can only edit quizzes you created.');
    }

    this.assertInstructorAssignedCourse(quiz.category_id, user);
    if (dto.category_id) {
      this.assertInstructorAssignedCourse(dto.category_id, user);
    }

    if (dto.category_id) {
      const category = await this.categoryRepo.findOne({
        where: { category_id: dto.category_id },
      });
      if (!category) {
        throw new NotFoundException(`Category ${dto.category_id} not found`);
      }
      quiz.category_id = dto.category_id;
    }

    if (dto.title !== undefined) quiz.title = dto.title.trim();
    if (dto.description !== undefined) quiz.description = dto.description.trim();
    if (dto.mode !== undefined) quiz.mode = dto.mode;
    if (dto.duration_minutes !== undefined) {
      quiz.duration_minutes = dto.duration_minutes;
    }
    if (dto.total_questions !== undefined) {
      quiz.total_questions = dto.total_questions;
    }
    if (dto.passing_score !== undefined) {
      quiz.passing_score = dto.passing_score;
    }
    if (dto.is_published !== undefined) {
      if (dto.is_published) {
        const available = await this.questionRepo.count({
          where: { category_id: quiz.category_id },
        });
        if (available === 0) {
          throw new BadRequestException(
            'Cannot publish a quiz whose category has no questions yet.',
          );
        }
      }
      quiz.is_published = dto.is_published;
    }
    if (dto.deadline_at !== undefined) {
      quiz.deadline_at = this.parseDeadlineInput(
        dto.deadline_at,
        quiz.deadline_at,
      );
    }

    await this.quizRepo.save(quiz);
    return this.findOne(id, user);
  }

  async setDeadline(id: string, deadlineAt: string | null, user: User) {
    const quiz = await this.quizRepo.findOne({ where: { quiz_id: id } });
    if (!quiz) {
      throw new NotFoundException(`Quiz ${id} not found`);
    }

    if (user.role !== UserRole.ADMIN && quiz.instructor_id !== user.user_id) {
      throw new ForbiddenException(
        'You can only set deadlines for quizzes you created.',
      );
    }

    this.assertInstructorAssignedCourse(quiz.category_id, user);

    quiz.deadline_at = this.parseDeadlineInput(deadlineAt, quiz.deadline_at);
    await this.quizRepo.save(quiz);
    return this.findOne(id, user);
  }

  async setPublished(id: string, isPublished: boolean, user: User) {
    const quiz = await this.quizRepo.findOne({ where: { quiz_id: id } });
    if (!quiz) {
      throw new NotFoundException(`Quiz ${id} not found`);
    }

    if (user.role !== UserRole.ADMIN && quiz.instructor_id !== user.user_id) {
      throw new ForbiddenException('You can only publish/unpublish your own quizzes.');
    }

    if (isPublished) {
      const available = await this.questionRepo.count({
        where: { category_id: quiz.category_id },
      });
      if (available === 0) {
        throw new BadRequestException(
          'Cannot publish quiz: category has 0 questions.',
        );
      }
    }

    quiz.is_published = isPublished;
    await this.quizRepo.save(quiz);
    return this.findOne(id, user);
  }

  async remove(id: string, user: User) {
    const quiz = await this.quizRepo.findOne({ where: { quiz_id: id } });
    if (!quiz) {
      throw new NotFoundException(`Quiz ${id} not found`);
    }

    if (user.role !== UserRole.ADMIN && quiz.instructor_id !== user.user_id) {
      throw new ForbiddenException('You can only delete quizzes you created.');
    }

    await this.quizRepo.remove(quiz);
    return { deleted: true, quiz_id: id };
  }

  async getAnalytics(id: string, user?: User) {
    const quiz = await this.quizRepo.findOne({
      where: { quiz_id: id },
      relations: ['category'],
    });
    if (!quiz) {
      throw new NotFoundException(`Quiz ${id} not found`);
    }

    if (
      user?.role === UserRole.INSTRUCTOR &&
      quiz.instructor_id !== user.user_id
    ) {
      throw new ForbiddenException(
        'You can only view analytics for quizzes you created.',
      );
    }

    const attempts = await this.attemptRepo.find({
      where: { quiz_id: id },
      relations: ['student'],
      order: { started_at: 'DESC' },
    });

    const completed = attempts.filter(
      (a) => a.status !== AttemptStatus.IN_PROGRESS,
    );
    const passedCount = completed.filter((a) => a.passed).length;
    const flaggedCount = completed.filter((a) =>
      FLAGGED_ATTEMPT_STATUSES.includes(a.status),
    ).length;
    const avgScore =
      completed.length > 0
        ? Math.round(
            (completed.reduce((s, a) => s + a.percentage, 0) /
              completed.length) *
              100,
          ) / 100
        : 0;

    const buckets = [
      { range: '0-20%', count: 0 },
      { range: '21-40%', count: 0 },
      { range: '41-60%', count: 0 },
      { range: '61-80%', count: 0 },
      { range: '81-100%', count: 0 },
    ];
    for (const a of completed) {
      if (a.percentage <= 20) buckets[0].count++;
      else if (a.percentage <= 40) buckets[1].count++;
      else if (a.percentage <= 60) buckets[2].count++;
      else if (a.percentage <= 80) buckets[3].count++;
      else buckets[4].count++;
    }

    return {
      quiz,
      total_attempts: attempts.length,
      completed_attempts: completed.length,
      passed_count: passedCount,
      failed_count: completed.length - passedCount,
      flagged_count: flaggedCount,
      average_percentage: avgScore,
      score_distribution: buckets,
      recent_attempts: completed.slice(0, 10).map((a) => ({
        attempt_id: a.attempt_id,
        student_name: a.student?.full_name ?? 'Student',
        percentage: a.percentage,
        passed: a.passed,
        status: a.status,
        is_result_released: a.is_result_released,
        review_note: a.review_note,
        violation_count: a.violation_count,
        submitted_at: a.submitted_at,
      })),
    };
  }

  async getQuizAttempts(quizId: string, user: User) {
    const quiz = await this.quizRepo.findOne({
      where: { quiz_id: quizId },
      relations: ['category'],
    });
    if (!quiz) {
      throw new NotFoundException(`Quiz ${quizId} not found`);
    }

    if (quiz.instructor_id !== user.user_id) {
      throw new ForbiddenException(
        'You can only view student attempts for quizzes you own.',
      );
    }

    const rawAttempts = await this.attemptRepo
      .createQueryBuilder('attempt')
      .leftJoinAndSelect('attempt.student', 'student')
      .where('attempt.quiz_id = :quizId', { quizId })
      .andWhere(
        '(attempt.submitted_at IS NOT NULL OR attempt.status IN (:...flaggedStatuses))',
        { flaggedStatuses: FLAGGED_ATTEMPT_STATUSES },
      )
      .orderBy('attempt.submitted_at', 'DESC', 'NULLS LAST')
      .addOrderBy('attempt.started_at', 'DESC')
      .getMany();

    const totalAttempts = rawAttempts.length;
    const uniqueStudentsCount = new Set(rawAttempts.map((a) => a.student_id))
      .size;
    const completed = rawAttempts.filter((a) => a.submitted_at !== null);
    const passedCount = completed.filter((a) => a.passed).length;
    const flaggedCount = rawAttempts.filter((a) =>
      FLAGGED_ATTEMPT_STATUSES.includes(a.status),
    ).length;

    const averageScore =
      completed.length > 0
        ? Math.round(
            (completed.reduce((s, a) => s + a.score, 0) / completed.length) *
              100,
          ) / 100
        : 0;

    const averagePercentage =
      completed.length > 0
        ? Math.round(
            (completed.reduce((s, a) => s + a.percentage, 0) /
              completed.length) *
              10,
          ) / 10
        : 0;

    const passRate =
      completed.length > 0
        ? Math.round((passedCount / completed.length) * 1000) / 10
        : 0;

    return {
      quiz: {
        quiz_id: quiz.quiz_id,
        title: quiz.title,
        description: quiz.description,
        mode: quiz.mode,
        duration_minutes: quiz.duration_minutes,
        total_questions: quiz.total_questions,
        passing_score: quiz.passing_score,
        is_published: quiz.is_published,
        deadline_at: quiz.deadline_at,
        category: quiz.category,
      },
      summary: {
        totalAttempts,
        uniqueStudentsCount,
        averageScore,
        averagePercentage,
        passRate,
        flaggedCount,
      },
      attempts: rawAttempts.map((a) => ({
        attempt_id: a.attempt_id,
        student: {
          user_id: a.student?.user_id ?? a.student_id,
          full_name: a.student?.full_name ?? 'Student',
          email: a.student?.email ?? '',
        },
        score: a.score,
        total_marks: a.total_marks,
        percentage: a.percentage,
        passed: a.passed,
        status: a.status,
        is_result_released: a.is_result_released,
        review_note: a.review_note,
        violation_count: a.violation_count,
        started_at: a.started_at,
        submitted_at: a.submitted_at,
      })),
    };
  }
}
