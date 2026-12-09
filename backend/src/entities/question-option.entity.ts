import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Question } from './question.entity';

@Entity({ name: 'question_options' })
export class QuestionOption {
  @PrimaryGeneratedColumn('uuid')
  option_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  question_id!: string;

  @Column({ type: 'text' })
  option_text!: string;

  @Column({ type: 'boolean', default: false })
  is_correct!: boolean;

  @ManyToOne(() => Question, (question) => question.options, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'question_id' })
  question!: Question;
}
