import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class InstructorReviewDto {
  @IsIn(['APPROVE', 'ESCALATE'])
  action!: 'APPROVE' | 'ESCALATE';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class AdminReviewDto {
  @IsIn(['APPROVE', 'INVALIDATE'])
  action!: 'APPROVE' | 'INVALIDATE';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
