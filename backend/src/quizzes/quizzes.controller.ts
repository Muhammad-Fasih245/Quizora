import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  IsBoolean,
  IsDateString,
  IsOptional,
  ValidateIf,
} from 'class-validator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../entities/user.entity';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { QueryQuizzesDto } from './dto/query-quizzes.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import { QuizzesService } from './quizzes.service';

class TogglePublishDto {
  @IsOptional()
  @IsBoolean()
  is_published?: boolean;
}

class SetDeadlineDto {
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsDateString()
  deadline_at!: string | null;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Get()
  findAll(@Query() query: QueryQuizzesDto, @CurrentUser() user: User) {
    return this.quizzesService.findAll(query, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Get('manage')
  findManaged(@Query() query: QueryQuizzesDto, @CurrentUser() user: User) {
    return this.quizzesService.findManaged(query, user);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.quizzesService.findOne(id, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Get(':id/preview')
  previewQuiz(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.quizzesService.previewQuiz(id, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Get(':id/analytics')
  getAnalytics(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.quizzesService.getAnalytics(id, user);
  }

  @Roles(UserRole.INSTRUCTOR)
  @Get(':quizId/attempts')
  getQuizAttempts(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @CurrentUser() user: User,
  ) {
    return this.quizzesService.getQuizAttempts(quizId, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Post()
  create(@Body() dto: CreateQuizDto, @CurrentUser() user: User) {
    return this.quizzesService.create(dto, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQuizDto,
    @CurrentUser() user: User,
  ) {
    return this.quizzesService.update(id, dto, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Patch(':id/publish')
  async togglePublish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: TogglePublishDto,
    @CurrentUser() user: User,
  ) {
    if (body.is_published !== undefined) {
      return this.quizzesService.setPublished(id, body.is_published, user);
    }
    const current = await this.quizzesService.findOne(id, user);
    return this.quizzesService.setPublished(id, !current.is_published, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Patch(':id/deadline')
  setDeadline(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SetDeadlineDto,
    @CurrentUser() user: User,
  ) {
    return this.quizzesService.setDeadline(id, body.deadline_at ?? null, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.quizzesService.remove(id, user);
  }
}
