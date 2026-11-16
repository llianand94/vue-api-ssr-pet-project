import { ApiProperty } from '@nestjs/swagger';
import { PAGE_SIZES } from '../config/index.js';
import { PartDto } from './part.dto.js';

export type PageSize = (typeof PAGE_SIZES)[number];

export class PartsPageDto {
  @ApiProperty({ type: [PartDto] })
  items!: PartDto[];

  @ApiProperty({
    description: 'All parts that match, not only this page',
    example: 17,
  })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ enum: PAGE_SIZES, example: 2 })
  pageSize!: PageSize;
}
