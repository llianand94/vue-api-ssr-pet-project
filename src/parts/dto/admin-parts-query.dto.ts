import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { SearchPartsQueryDto } from './search-parts-query.dto.js';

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
}
