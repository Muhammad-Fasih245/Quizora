import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AttemptStatus } from '../common/enums';
import { Quiz } from './quiz.entity';
import { User } from './user.entity';
import { AttemptAnswer } from './attempt-answer.entity';
import { AuditLog } from './audit-log.entity';

@Entity({ name: 'quiz_attempts' })
export class QuizAttempt {
  @PrimaryGeneratedColumn('uuid')
  attempt_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  quiz_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  student_id!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  started_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  submitted_at!: Date | null;

  @Column({ type: 'float', default: 0 })
  score!: number;

  @Column({ type: 'float', default: 0 })
  total_marks!: number;

  @Column({ type: 'float', default: 0 })
  percentage!: number;

  @Column({ type: 'boolean', default: false })
  passed!: boolean;

  @Index()
  @Column({
    type: 'enum',
    enum: AttemptStatus,
    default: AttemptStatus.IN_PROGRESS,
  })
  status!: AttemptStatus;

  @Column({ type: 'int', default: 0 })
  violation_count!: number;

  @Index()
  @Column({ type: 'boolean', default: true })
  is_result_released!: boolean;

  @Column({ type: 'text', nullable: true })
  review_note!: string | null;

  @Column({ type: 'uuid', nullable: true })
  reviewed_by!: string | null;

  @ManyToOne(() => Quiz, (quiz) => quiz.attempts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id' })
  quiz!: Quiz;

  @ManyToOne(() => User, (user) => user.attempts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reviewed_by' })
  reviewer?: User | null;

  @OneToMany(() => AttemptAnswer, (answer) => answer.attempt, { cascade: true })
  answers!: AttemptAnswer[];

  @OneToMany(() => AuditLog, (log) => log.attempt)
  audit_logs!: AuditLog[];
}
