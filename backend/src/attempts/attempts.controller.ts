import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../entities/user.entity';
import { AttemptsService } from './attempts.service';
import { AdminReviewDto, InstructorReviewDto } from './dto/review-attempt.dto';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { PdfScorecardService } from './pdf-scorecard.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attempts')
export class AttemptsController {
  constructor(
    private readonly attemptsService: AttemptsService,
    private readonly pdfScorecardService: PdfScorecardService,
  ) {}

  @Get('my')
  getMyAttempts(@CurrentUser() user: User) {
    return this.attemptsService.getMyAttempts(user);
  }

  @Get('my-history')
  getMyHistory(@CurrentUser() user: User) {
    return this.attemptsService.getMyAttempts(user);
  }

  @Get('analytics/student')
  getStudentAnalytics(@CurrentUser() user: User) {
    return this.attemptsService.getStudentAnalytics(user.user_id);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Get('analytics/instructor')
  getInstructorAnalytics(@CurrentUser() user: User) {
    return this.attemptsService.getInstructorAnalytics(user);
  }

  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @Get('instructor')
  getInstructorAttempts(@CurrentUser() user: User) {
    return this.attemptsService.getInstructorAnalytics(user);
  }

  @Roles(UserRole.INSTRUCTOR)
  @Get('instructor/flagged')
  getInstructorFlagged(@CurrentUser() user: User) {
    return this.attemptsService.getInstructorFlaggedAttempts(user);
  }

  @Roles(UserRole.INSTRUCTOR)
  @Patch('instructor/:id/review')
  reviewByInstructor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstructorReviewDto,
    @CurrentUser() user: User,
  ) {
    return this.attemptsService.reviewInstructorAttempt(id, dto, user);
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/escalated')
  getAdminEscalated() {
    return this.attemptsService.getAdminEscalatedAttempts();
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/:id/review')
  reviewByAdmin(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminReviewDto,
    @CurrentUser() user: User,
  ) {
    return this.attemptsService.reviewAdminAttempt(id, dto, user);
  }

  @Post('start-adaptive')
  startAdaptiveAttempt(@CurrentUser() user: User) {
    return this.attemptsService.startAdaptiveAttempt(user);
  }

  @Post('start/:quizId')
  startAttempt(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @CurrentUser() user: User,
  ) {
    return this.attemptsService.startAttempt(quizId, user);
  }

  @Get(':id/pdf')
  async downloadPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('accent') accent: string | undefined,
    @Query('theme') theme: string | undefined,
    @CurrentUser() user: User,
    @Res() res: Response,
  ) {
    const attempt = await this.attemptsService.getAttemptForPdf(id, user);
    const prefAccent =
      typeof user.preferences?.accent === 'string'
        ? user.preferences.accent
        : undefined;
    const pdfBuffer = await this.pdfScorecardService.generateScorecardPdf(
      attempt,
      {
        accent: accent ?? prefAccent,
        theme,
      },
    );

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="quizora-scorecard-${id.slice(0, 8)}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });
    res.send(pdfBuffer);
  }

  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':attemptId/instructor-review')
  getInstructorAttemptReview(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @CurrentUser() user: User,
  ) {
    return this.attemptsService.getInstructorAttemptReview(attemptId, user);
  }

  @Get(':id')
  getAttemptDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.attemptsService.getAttemptDetail(id, user);
  }

  @Post(':id/submit')
  submitAttempt(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitAttemptDto,
    @CurrentUser() user: User,
  ) {
    return this.attemptsService.submitAttempt(id, dto, user);
  }
}
