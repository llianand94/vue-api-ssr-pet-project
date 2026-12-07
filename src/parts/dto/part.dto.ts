import { ApiProperty } from '@nestjs/swagger';

export class PartDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'brake-pads-bosch' })
  slug!: string;

  @ApiProperty({ example: 'Front brake pads' })
  name!: string;

  @ApiProperty({ example: 'Bosch' })
  brand!: string;

  @ApiProperty({ example: 'Front brake pad set' })
  description!: string;

  @ApiProperty({
    description:
      'Main part number as printed, with spaces and dashes: the first of the part numbers',
    example: '0 986 494 105',
  })
  partNumber!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'null = price on request',
    example: 49.9,
  })
  price!: number | null;

  @ApiProperty({ description: 'Slug of the category', example: 'brakes' })
  categorySlug!: string;
}
