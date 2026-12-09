import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { QuizAttempt } from './quiz-attempt.entity';
import { Question } from './question.entity';
import { QuestionOption } from './question-option.entity';

@Entity({ name: 'attempt_answers' })
@Unique(['attempt_id', 'question_id'])
export class AttemptAnswer {
  @PrimaryGeneratedColumn('uuid')
  answer_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  attempt_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  question_id!: string;

  @Column({ type: 'uuid', nullable: true })
  selected_option_id!: string | null;

  @Column({ type: 'int', default: 0 })
  time_spent_seconds!: number;

  @Column({ type: 'boolean', default: false })
  is_correct!: boolean;

  @ManyToOne(() => QuizAttempt, (attempt) => attempt.answers, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'attempt_id' })
  attempt!: QuizAttempt;

  @ManyToOne(() => Question, (question) => question.attempt_answers, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'question_id' })
  question!: Question;

  @ManyToOne(() => QuestionOption, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'selected_option_id' })
  selected_option!: QuestionOption | null;
}
