import { IsString, MaxLength, MinLength } from 'class-validator';

export class AdminUpdateUserPasswordDto {
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  @MaxLength(72)
  new_password!: string;
}
