import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../common/enums';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  full_name!: string;

  @IsEmail()
  @MaxLength(180)
  email!: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  @MaxLength(72)
  password!: string;

  @IsOptional()
  @IsIn([UserRole.STUDENT, UserRole.INSTRUCTOR], {
    message: 'Self-registration role must be STUDENT or INSTRUCTOR',
  })
  role?: UserRole.STUDENT | UserRole.INSTRUCTOR;
}
