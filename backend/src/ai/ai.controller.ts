import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../entities/user.entity';
import { AiService } from './ai.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('recommendations')
  getMyRecommendations(@CurrentUser() user: User) {
    return this.aiService.getStudentRecommendations(user.user_id);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Get('metrics')
  getModelMetrics() {
    return this.aiService.getModelMetrics();
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Get('difficulty-drift')
  getDifficultyDrift(@CurrentUser() user: User) {
    return this.aiService.getDifficultyDriftReport(user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Post('recalibrate')
  recalibrateAll(@CurrentUser() user: User) {
    return this.aiService.recalibrateForUser(user);
  }
}
