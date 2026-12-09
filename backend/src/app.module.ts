import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminModule } from './admin/admin.module';
import { AiModule } from './ai/ai.module';
import { AttemptsModule } from './attempts/attempts.module';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { buildTypeOrmOptions } from './database/data-source';
import { NotificationsModule } from './notifications/notifications.module';
import { ProctoringModule } from './proctoring/proctoring.module';
import { QuestionsModule } from './questions/questions.module';
import { QuizzesModule } from './quizzes/quizzes.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        buildTypeOrmOptions(
          config.get<string>('DATABASE_URL'),
          config.get<string>('DB_SSL'),
          config.get<string>('DB_SYNCHRONIZE') !== 'false',
        ),
    }),
    AuthModule,
    CategoriesModule,
    QuestionsModule,
    QuizzesModule,
    AttemptsModule,
    ProctoringModule,
    AiModule,
    NotificationsModule,
    AdminModule,
  ],
})
export class AppModule {}
