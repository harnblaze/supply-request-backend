import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ApplicationStatus } from '../../../../generated/prisma/client';

const EDITABLE_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.DRAFT,
  ApplicationStatus.SENT_TO_SUPPLY,
];

export class UpdateApplicationDto {
  @ApiPropertyOptional({ maxLength: 128, example: 'Z-2026-000123' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  applicationNumber?: string;

  @ApiPropertyOptional({ enum: EDITABLE_STATUSES })
  @IsOptional()
  @IsIn(EDITABLE_STATUSES)
  status?: ApplicationStatus;

  @ApiPropertyOptional({ maxLength: 10_000 })
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  comment?: string;
}
