import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  COORDINATOR_NOTES_MAX_LENGTH,
  HOME_AREA_MAX_LENGTH,
} from '@giving-day/shared';
import { IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

export class UpdateVolunteerProfileDto {
  @ApiPropertyOptional({
    type: String,
    example: 'Neve Erez',
    nullable: true,
    description: 'Volunteer neighborhood only. No exact home address.',
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(HOME_AREA_MAX_LENGTH)
  homeArea?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: 'Prefers morning pickups',
    nullable: true,
    description: 'Coordinator-only notes. Never shown to volunteers.',
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(COORDINATOR_NOTES_MAX_LENGTH)
  coordinatorNotes?: string | null;
}
