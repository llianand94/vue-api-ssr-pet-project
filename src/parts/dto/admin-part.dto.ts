import { ApiProperty } from '@nestjs/swagger';
import { VehicleDto } from '../../vehicles/dto/vehicle.dto.js';

export class AdminPartDto {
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
    type: Number,
    nullable: true,
    description: 'null = price on request',
    example: 49.9,
  })
  price!: number | null;

  @ApiProperty({ example: 1 })
  categoryId!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: { width: '142 mm' },
  })
  specs!: Record<string, unknown> | null;

  @ApiProperty({
    type: [String],
    description: 'All numbers as printed',
    example: ['0 986 494 105'],
  })
  partNumbers!: string[];

  @ApiProperty({
    type: [VehicleDto],
    description: 'Vehicles the part fits, ordered by id',
  })
  vehicles!: VehicleDto[];
}
