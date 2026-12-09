import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinTable,
  ManyToMany,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserRole } from '../common/enums';
import { Category } from './category.entity';
import { Quiz } from './quiz.entity';
import { Question } from './question.entity';
import { QuizAttempt } from './quiz-attempt.entity';
import { AuditLog } from './audit-log.entity';

@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn('uuid')
  user_id!: string;

  @Column({ type: 'varchar', length: 120 })
  full_name!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 180, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 255, select: false })
  password_hash!: string;

  @Index()
  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.STUDENT,
  })
  role!: UserRole;

  @Column({ type: 'varchar', length: 120, nullable: true })
  department?: string | null;

  @Column({ type: 'text', nullable: true })
  bio?: string | null;

  @Column({ type: 'varchar', length: 32, default: 'indigo' })
  avatar_color?: string;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  preferences?: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @OneToMany(() => Category, (category) => category.creator)
  categories!: Category[];

  @OneToMany(() => Quiz, (quiz) => quiz.instructor)
  quizzes!: Quiz[];

  @OneToMany(() => Question, (question) => question.instructor)
  questions!: Question[];

  @OneToMany(() => QuizAttempt, (attempt) => attempt.student)
  attempts!: QuizAttempt[];

  @OneToMany(() => AuditLog, (log) => log.user)
  audit_logs!: AuditLog[];

  @ManyToMany(() => Category, (category) => category.assignedInstructors)
  @JoinTable({
    name: 'instructor_categories',
    joinColumn: { name: 'user_id', referencedColumnName: 'user_id' },
    inverseJoinColumn: { name: 'category_id', referencedColumnName: 'category_id' },
  })
  assignedCategories?: Category[];
}
