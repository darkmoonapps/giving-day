import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsUUID } from 'class-validator';

export class AddCoordinatorDto {
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    example: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'email',
    example: 'coordinator@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;
}
