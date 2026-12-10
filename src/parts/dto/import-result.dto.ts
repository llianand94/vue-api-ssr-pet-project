import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ImportRowErrorDto {
  @ApiProperty({
    description: 'Row of the table, the header is row 1',
    example: 3,
  })
  row!: number;

  @ApiProperty({ example: 'Unknown category "brake"' })
  message!: string;
}

export class ImportResultDto {
  @ApiProperty({ description: 'Parts that did not exist before', example: 12 })
  created!: number;

  @ApiProperty({ description: 'Parts found by slug and rewritten', example: 3 })
  updated!: number;

  @ApiProperty({
    type: [ImportRowErrorDto],
    description: 'Rows that were skipped. The other rows are imported anyway',
  })
  errors!: ImportRowErrorDto[];

  @ApiPropertyOptional({
    description:
      'Set only when the import stopped on an unexpected error (for example, the database went away). Rows before it are saved, this row and the next ones are not',
    example: 120,
  })
  stoppedAtRow?: number;
}
