import { ApiProperty } from '@nestjs/swagger';

export class VehicleDto {
  @ApiProperty({ example: 6 })
  id!: number;

  @ApiProperty({ example: 'BMW' })
  make!: string;

  @ApiProperty({ example: 'bmw' })
  makeSlug!: string;

  @ApiProperty({ example: 'X5' })
  model!: string;

  @ApiProperty({ example: 'x5' })
  modelSlug!: string;

  @ApiProperty({
    description: 'Generation / body code, for example "VII" or "F30"',
    example: 'G05',
  })
  generation!: string;

  @ApiProperty({ example: 2018 })
  yearFrom!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'null = still in production',
    example: null,
  })
  yearTo!: number | null;

  @ApiProperty({ example: 'xDrive30d' })
  engine!: string;
}
