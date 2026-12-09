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
import { QuizMode } from '../common/enums';
import { Category } from './category.entity';
import { User } from './user.entity';
import { QuizAttempt } from './quiz-attempt.entity';

@Entity({ name: 'quizzes' })
export class Quiz {
  @PrimaryGeneratedColumn('uuid')
  quiz_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  category_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  instructor_id!: string;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'text', default: '' })
  description!: string;

  @Index()
  @Column({
    type: 'enum',
    enum: QuizMode,
    default: QuizMode.PRACTICE,
  })
  mode!: QuizMode;

  @Column({ type: 'int', default: 15 })
  duration_minutes!: number;

  @Column({ type: 'int', default: 5 })
  total_questions!: number;

  @Column({ type: 'float', default: 60 })
  passing_score!: number;

  @Index()
  @Column({ type: 'boolean', default: false })
  is_published!: boolean;

  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  deadline_at!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @ManyToOne(() => Category, (category) => category.quizzes, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'category_id' })
  category!: Category;

  @ManyToOne(() => User, (user) => user.quizzes, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'instructor_id' })
  instructor!: User;

  @OneToMany(() => QuizAttempt, (attempt) => attempt.quiz)
  attempts!: QuizAttempt[];
}
