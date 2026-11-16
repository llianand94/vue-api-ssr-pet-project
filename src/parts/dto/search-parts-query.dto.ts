import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PartsQueryDto } from './parts-query.dto.js';

export class SearchPartsQueryDto extends PartsQueryDto {
  // a long q only makes the LIKE scans slower, so it is capped
  @ApiPropertyOptional({
    description:
      'Part number (prefix, separators and case are ignored) or a word from the name. Empty q gives an empty page',
    example: 'W 712',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}
