import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Difficulty } from '../common/enums';
import { Category } from './category.entity';
import { User } from './user.entity';
import { QuestionOption } from './question-option.entity';
import { AttemptAnswer } from './attempt-answer.entity';

@Entity({ name: 'questions' })
export class Question {
  @PrimaryGeneratedColumn('uuid')
  question_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  category_id!: string;

  @Index()
  @Column({ type: 'uuid' })
  instructor_id!: string;

  @Column({ type: 'text' })
  question_text!: string;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  image_url!: string | null;

  @Index()
  @Column({
    type: 'enum',
    enum: Difficulty,
    default: Difficulty.MEDIUM,
  })
  declared_difficulty!: Difficulty;

  @Column({
    type: 'enum',
    enum: Difficulty,
    nullable: true,
  })
  ai_predicted_difficulty!: Difficulty | null;

  @Column({ type: 'float', nullable: true })
  ai_confidence!: number | null;

  @Column({ type: 'float', default: 1 })
  marks!: number;

  @Column({ type: 'text', default: '' })
  explanation!: string;

  @ManyToOne(() => Category, (category) => category.questions, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'category_id' })
  category!: Category;

  @ManyToOne(() => User, (user) => user.questions, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'instructor_id' })
  instructor!: User;

  @OneToMany(() => QuestionOption, (option) => option.question, {
    cascade: true,
  })
  options!: QuestionOption[];

  @OneToMany(() => AttemptAnswer, (answer) => answer.question)
  attempt_answers!: AttemptAnswer[];
}
