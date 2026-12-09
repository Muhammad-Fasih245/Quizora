import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { QuizMode } from '../../common/enums';

export class CreateQuizDto {
  @IsUUID()
  category_id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(QuizMode)
  mode!: QuizMode;

  @IsInt()
  @Min(1)
  @Max(240)
  duration_minutes!: number;

  @IsInt()
  @Min(1)
  @Max(100)
  total_questions!: number;

  @IsNumber()
  @Min(1)
  @Max(100)
  passing_score!: number;

  @IsOptional()
  @IsBoolean()
  is_published?: boolean;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsDateString()
  deadline_at?: string | null;
}
