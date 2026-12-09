import 'dotenv/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import {
  AttemptAnswer,
  AuditLog,
  Category,
  Question,
  QuestionOption,
  Quiz,
  QuizAttempt,
  User,
} from '../entities';

export const ENTITIES = [
  User,
  Category,
  Quiz,
  Question,
  QuestionOption,
  QuizAttempt,
  AttemptAnswer,
  AuditLog,
];

export function buildTypeOrmOptions(
  databaseUrl = process.env.DATABASE_URL,
  dbSsl = process.env.DB_SSL,
  synchronize = process.env.DB_SYNCHRONIZE !== 'false',
): DataSourceOptions {
  return {
    type: 'postgres',
    url: databaseUrl,
    ssl: dbSsl === 'false' ? false : { rejectUnauthorized: false },
    entities: ENTITIES,
    synchronize,
    logging: false,
    extra: {
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    },
  };
}

export const AppDataSource = new DataSource(buildTypeOrmOptions());
