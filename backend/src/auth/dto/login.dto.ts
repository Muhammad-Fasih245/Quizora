import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class LoginDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @Matches(/^\S+@\S+\.\S+$/, {
    message: 'Please enter a valid email address',
  })
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
