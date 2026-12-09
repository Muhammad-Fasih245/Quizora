import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Difficulty } from '../../common/enums';

export class CreateQuestionOptionDto {
  @IsString()
  @IsNotEmpty()
  option_text!: string;

  @IsBoolean()
  is_correct!: boolean;
}

export class CreateQuestionDto {
  @IsUUID()
  category_id!: string;

  @IsString()
  @IsNotEmpty()
  question_text!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  image_url?: string | null;

  @IsEnum(Difficulty)
  declared_difficulty!: Difficulty;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(100)
  marks?: number;

  @IsOptional()
  @IsString()
  explanation?: string;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionOptionDto)
  options!: CreateQuestionOptionDto[];
}
