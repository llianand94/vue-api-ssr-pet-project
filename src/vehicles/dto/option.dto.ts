import { ApiProperty } from '@nestjs/swagger';

// a make or a model in the filter dropdowns
export class OptionDto {
  @ApiProperty({ example: '3-series' })
  slug!: string;

  @ApiProperty({ example: '3 Series' })
  name!: string;
}
