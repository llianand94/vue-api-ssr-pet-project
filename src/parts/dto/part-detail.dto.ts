import { ApiProperty } from '@nestjs/swagger';
import { PartDto } from './part.dto.js';
import { VehicleDto } from '../../vehicles/dto/vehicle.dto.js';

export class PartDetailDto extends PartDto {
  @ApiProperty({
    type: [String],
    description:
      'All part numbers as printed, in the order they were added. The first one is partNumber',
    example: ['0 986 494 105', '1302-7541'],
  })
  partNumbers!: string[];

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'Specs as name -> text ({} when there are none). The order of the pairs is not guaranteed: MySQL keeps JSON keys sorted',
    example: { width: '142 mm' },
  })
  specs!: Record<string, string>;

  @ApiProperty({
    type: [VehicleDto],
    description: 'Vehicles the part fits, ordered by id. [] when none are linked',
  })
  vehicles!: VehicleDto[];
}
