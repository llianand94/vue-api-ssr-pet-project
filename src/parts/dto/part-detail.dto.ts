import { ApiProperty } from '@nestjs/swagger';
import { PartDto } from './part.dto.js';

export class PartDetailDto extends PartDto {
  @ApiProperty({
    type: [String],
    description:
      'All part numbers as printed, in the order they were added. The first one is partNumber',
    example: ['0 986 494 105', '1302-7541'],
  })
  partNumbers!: string[];
}
