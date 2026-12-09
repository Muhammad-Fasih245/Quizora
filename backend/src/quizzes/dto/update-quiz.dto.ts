import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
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

export class UpdateQuizDto {
  @IsOptional()
  @IsUUID()
  category_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(QuizMode)
  mode?: QuizMode;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(240)
  duration_minutes?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  total_questions?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  passing_score?: number;

  @IsOptional()
  @IsBoolean()
  is_published?: boolean;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @IsDateString()
  deadline_at?: string | null;
}
