import { ApiProperty } from '@nestjs/swagger';

export class CategoryDto {
  @ApiProperty({ example: 'brakes' })
  slug!: string;

  @ApiProperty({ example: 'Brakes' })
  name!: string;
}
