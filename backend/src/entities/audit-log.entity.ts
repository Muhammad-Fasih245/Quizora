import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AuditActionType } from '../common/enums';
import { User } from './user.entity';
import { QuizAttempt } from './quiz-attempt.entity';

@Entity({ name: 'audit_logs' })
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  log_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  user_id!: string;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  attempt_id!: string | null;

  @Index()
  @Column({
    type: 'enum',
    enum: AuditActionType,
  })
  action_type!: AuditActionType;

  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @ManyToOne(() => User, (user) => user.audit_logs, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @ManyToOne(() => QuizAttempt, (attempt) => attempt.audit_logs, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'attempt_id' })
  attempt!: QuizAttempt | null;
}
