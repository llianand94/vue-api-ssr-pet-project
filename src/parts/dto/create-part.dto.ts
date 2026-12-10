import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  Validate,
} from 'class-validator';
import { IsSpecsConstraint } from './specs.validator.js';

export class CreatePartDto {
  @ApiProperty({
    description: 'Lowercase words joined by dashes. It is the public URL',
    maxLength: 191,
    example: 'oil-filter-mann',
  })
  @IsString()
  @MaxLength(191)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must be lowercase letters and digits joined by dashes',
  })
  slug!: string;

  @ApiProperty({ maxLength: 255, example: 'Oil filter' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ maxLength: 191, example: 'MANN-FILTER' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(191)
  brand!: string;

  @ApiProperty({ example: 'Spin-on oil filter' })
  @IsString()
  @IsNotEmpty()
  // TEXT holds 65535 bytes and utf8mb4 is up to 4 bytes per character
  @MaxLength(16000)
  description!: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 0,
    maximum: 99999999.99,
    description: 'Omit or null = price on request',
    example: 49.9,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  price?: number | null;

  @ApiProperty({ minimum: 1, example: 2 })
  @IsInt()
  @Min(1)
  categoryId!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(191, { each: true })
  partNumbers?: string[] 

  @ApiPropertyOptional({
    type: [Number],
    description: 'Vehicles the part fits. Omit for none',
    example: [3, 6],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  vehicleIds?: number[];

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string' },
    nullable: true,
    description: 'Specs as name -> text. Omit for none',
    example: { width: '142 mm', height: '85 mm' },
  })
  @IsOptional()
  @Validate(IsSpecsConstraint)
  specs?: Record<string, string> | null;
}
