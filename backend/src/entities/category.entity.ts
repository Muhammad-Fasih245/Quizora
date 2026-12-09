import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Quiz } from './quiz.entity';
import { Question } from './question.entity';

@Entity({ name: 'categories' })
export class Category {
  @PrimaryGeneratedColumn('uuid')
  category_id!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 120, unique: true })
  name!: string;

  @Column({ type: 'text', default: '' })
  description!: string;

  @Column({ type: 'varchar', length: 1000, default: 'BookOpen' })
  icon!: string;

  @Index()
  @Column({ type: 'uuid' })
  created_by!: string;

  @ManyToOne(() => User, (user) => user.categories, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @OneToMany(() => Quiz, (quiz) => quiz.category)
  quizzes!: Quiz[];

  @OneToMany(() => Question, (question) => question.category)
  questions!: Question[];

  @ManyToMany(() => User, (user) => user.assignedCategories)
  assignedInstructors?: User[];
}
