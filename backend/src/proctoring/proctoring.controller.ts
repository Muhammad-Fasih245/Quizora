import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../entities/user.entity';
import { LogProctoringDto } from './dto/log-proctoring.dto';
import { ProctoringService } from './proctoring.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('proctoring')
export class ProctoringController {
  constructor(private readonly proctoringService: ProctoringService) {}

  @Get('policy')
  getPolicy() {
    return this.proctoringService.getPolicy();
  }

  @Post('log')
  logViolation(@Body() dto: LogProctoringDto, @CurrentUser() user: User) {
    return this.proctoringService.logViolation(dto, user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Get('logs')
  getLogs(
    @CurrentUser() user: User,
    @Query('quizId') quizId?: string,
    @Query('actionType') actionType?: string,
  ) {
    return this.proctoringService.getProctoringLogs(quizId, actionType, user);
  }
}
