import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

// Query strings: every value is a string (or an array if the param is repeated).
// The decorators only check type and length; page, limit and vehicleId are
// parsed leniently in the service (bad values fall back to defaults).
export class PartsQueryDto {
  @ApiPropertyOptional({ description: 'Category slug', example: 'brakes' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({
    description: 'Make slug, fitment filter',
    example: 'bmw',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  make?: string;

  @ApiPropertyOptional({
    description: 'Model slug, fitment filter',
    example: 'x5',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @ApiPropertyOptional({
    description: 'Vehicle id, fitment filter',
    example: '6',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  vehicleId?: string;

  @ApiPropertyOptional({
    description: 'Page number, starts at 1',
    example: '1',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  page?: string;

  @ApiPropertyOptional({
    description: 'Page size: 2, 6, 12 or 24 (anything else falls back to 2)',
    example: '6',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  limit?: string;
}
