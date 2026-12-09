import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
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
import { AdminService } from './admin.service';
import { QueryAuditLogsDto } from './dto/query-audit-logs.dto';
import { AdminAllotCoursesDto } from './dto/update-courses.dto';
import { AdminUpdateUserPasswordDto } from './dto/update-password.dto';
import { UpdateUserRoleDto } from './dto/update-role.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  getOverview() {
    return this.adminService.getOverview();
  }

  @Get('users')
  listUsers(
    @Query('search') search?: string,
    @Query('role') role?: UserRole,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.adminService.listUsers({ search, role, page, limit });
  }

  @Patch('users/:id/role')
  updateUserRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() actor: User,
  ) {
    return this.adminService.updateUserRole(id, dto.role, actor);
  }

  @Patch('users/:id/password')
  updateUserPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminUpdateUserPasswordDto,
    @CurrentUser() actor: User,
  ) {
    return this.adminService.updateUserPassword(id, dto.new_password, actor);
  }

  @Patch('users/:id/courses')
  allotInstructorCourses(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminAllotCoursesDto,
    @CurrentUser() actor: User,
  ) {
    return this.adminService.allotInstructorCourses(id, dto.categoryIds, actor);
  }

  @Get('audit-logs')
  getAuditLogs(@Query() query: QueryAuditLogsDto) {
    return this.adminService.getAuditLogs(query);
  }

  @Get('export/users')
  async exportUsersCsv(@Res() res: Response) {
    const csv = await this.adminService.exportUsersCsv();
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="quizora-users-${new Date().toISOString().slice(0, 10)}.csv"`,
    });
    res.send(csv);
  }

  @Get('export/audit-logs')
  async exportAuditLogsCsv(@Res() res: Response) {
    const csv = await this.adminService.exportAuditLogsCsv();
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="quizora-audit-logs-${new Date().toISOString().slice(0, 10)}.csv"`,
    });
    res.send(csv);
  }
}
