import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export const AVATAR_COLORS = [
  'indigo',
  'emerald',
  'violet',
  'amber',
  'rose',
] as const;

export class UpdateProfileDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  full_name?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/^\S+@\S+\.\S+$/, {
    message: 'Please enter a valid email address',
  })
  @MaxLength(180)
  email?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(120)
  department?: string | null;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(600)
  bio?: string | null;

  @IsOptional()
  @IsString()
  @IsIn(AVATAR_COLORS, {
    message: `avatar_color must be one of: ${AVATAR_COLORS.join(', ')}`,
  })
  avatar_color?: string;

  @IsOptional()
  @IsObject()
  preferences?: Record<string, unknown>;
}
