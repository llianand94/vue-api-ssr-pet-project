import { ApiProperty } from '@nestjs/swagger';

export class AdminStatsMissingDto {
  @ApiProperty({ description: 'Parts without a price', example: 4 })
  price!: number;

  @ApiProperty({ description: 'Parts without any part number', example: 2 })
  numbers!: number;

  @ApiProperty({
    description: 'Parts with no specs (null or an empty object)',
    example: 9,
  })
  specs!: number;

  @ApiProperty({ description: 'Parts that fit no vehicle', example: 3 })
  vehicles!: number;
}

export class AdminStatsCategoryDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'brake-pads' })
  slug!: string;

  @ApiProperty({ example: 'Brake pads' })
  name!: string;

  @ApiProperty({ description: 'Parts in this category', example: 12 })
  count!: number;
}

export class AdminStatsRecentDto {
  @ApiProperty({ example: 7 })
  id!: number;

  @ApiProperty({ example: 'brake-pads-bosch' })
  slug!: string;

  @ApiProperty({ example: 'Brake pads front' })
  name!: string;

  @ApiProperty({ example: 'Bosch' })
  brand!: string;

  @ApiProperty({
    description: 'ISO 8601',
    example: '2026-12-10T13:47:34.000Z',
  })
  updatedAt!: string;
}

export class AdminStatsDto {
  @ApiProperty({ description: 'All parts', example: 120 })
  total!: number;

  @ApiProperty({ type: AdminStatsMissingDto })
  missing!: AdminStatsMissingDto;

  @ApiProperty({
    type: [AdminStatsCategoryDto],
    description: 'Every category, including empty ones, ordered by name',
  })
  categories!: AdminStatsCategoryDto[];

  @ApiProperty({
    type: [AdminStatsRecentDto],
    description: 'The 5 most recently updated parts, newest first',
  })
  recent!: AdminStatsRecentDto[];
}
