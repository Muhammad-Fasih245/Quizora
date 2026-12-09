import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class SubmitAnswerItemDto {
  @IsUUID()
  question_id!: string;

  @IsOptional()
  @IsUUID()
  selected_option_id?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  time_spent_seconds?: number;
}

export class SubmitAttemptDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SubmitAnswerItemDto)
  answers!: SubmitAnswerItemDto[];

  @IsOptional()
  @IsBoolean()
  auto_submitted?: boolean;

  @IsOptional()
  @IsBoolean()
  autoSubmittedDueToViolation?: boolean;
}
