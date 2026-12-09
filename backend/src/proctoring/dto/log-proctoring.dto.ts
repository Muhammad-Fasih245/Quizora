import {
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsUUID,
  Min,
  ValidateIf,
} from 'class-validator';
import { AuditActionType } from '../../common/enums';

export const PROCTORING_EVENT_TYPES = [
  AuditActionType.TAB_SWITCH,
  AuditActionType.WINDOW_BLUR,
  AuditActionType.FULLSCREEN_EXIT,
  AuditActionType.PROLONGED_ABSENCE_5S,
  AuditActionType.PROLONGED_ABSENCE_10S,
] as const;

export type ProctoringEventType = (typeof PROCTORING_EVENT_TYPES)[number];

export class LogProctoringDto {
  @ValidateIf((o: LogProctoringDto) => o.attemptId === undefined)
  @IsUUID()
  attempt_id?: string;

  @ValidateIf((o: LogProctoringDto) => o.attempt_id === undefined)
  @IsUUID()
  attemptId?: string;

  @ValidateIf((o: LogProctoringDto) => o.eventType === undefined)
  @IsIn(PROCTORING_EVENT_TYPES)
  action_type?: ProctoringEventType;

  @ValidateIf((o: LogProctoringDto) => o.action_type === undefined)
  @IsIn(PROCTORING_EVENT_TYPES)
  eventType?: ProctoringEventType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  elapsedOutsideSeconds?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
