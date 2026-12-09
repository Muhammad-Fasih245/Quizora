import { ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class AdminAllotCoursesDto {
  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  categoryIds!: string[];
}
