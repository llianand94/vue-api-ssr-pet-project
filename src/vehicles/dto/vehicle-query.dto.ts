import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

// query string of GET /vehicles; both fields are optional filters
export class VehicleQueryDto {
  @ApiPropertyOptional({ description: 'Make slug', example: 'bmw' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  make?: string;

  @ApiPropertyOptional({ description: 'Model slug', example: 'x5' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;
}
