import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PartsQueryDto } from './parts-query.dto.js';

export class SearchPartsQueryDto extends PartsQueryDto {
  // a long q only makes the LIKE scans slower, so it is capped
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}
