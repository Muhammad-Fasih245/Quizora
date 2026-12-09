import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { AttemptAnswer } from '../entities/attempt-answer.entity';
import { AuditLog } from '../entities/audit-log.entity';
import { Category } from '../entities/category.entity';
import { Question } from '../entities/question.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { Quiz } from '../entities/quiz.entity';
import { AttemptsController } from './attempts.controller';
import { AttemptsService } from './attempts.service';
import { PdfScorecardService } from './pdf-scorecard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      QuizAttempt,
      AttemptAnswer,
      Quiz,
      Question,
      AuditLog,
      Category,
    ]),
    AiModule,
  ],
  controllers: [AttemptsController],
  providers: [AttemptsService, PdfScorecardService],
  exports: [AttemptsService],
})
export class AttemptsModule {}
