import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { SearchPartsQueryDto } from './search-parts-query.dto.js';
import { MISSING_KINDS, type MissingKind } from '../missing.js';

// The admin list is the public search with one difference: an empty q is not
// an empty page but the whole list.
export class AdminPartsQueryDto extends SearchPartsQueryDto {
  @ApiPropertyOptional({
    description:
      'Searches the name, brand, slug and part numbers (separators and case are ignored in numbers). Empty or missing q lists every part',
    example: 'W 712',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  override q?: string = undefined;

  @ApiPropertyOptional({
    enum: MISSING_KINDS,
    description:
      'Only parts that lack this: no price, no part numbers, no specs or no vehicles. Combines with q, category, page and limit',
  })
  @IsOptional()
  @IsIn(MISSING_KINDS)
  missing?: MissingKind;
}
