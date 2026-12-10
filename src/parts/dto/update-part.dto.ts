import { ApiPropertyOptional } from '@nestjs/swagger';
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
  ValidateIf,
} from 'class-validator';
import { IsSpecsConstraint } from './specs.validator.js';

const notUndefined = (_: unknown, value: unknown) => value !== undefined;

export class UpdatePartDto {
  @ApiPropertyOptional({
    description:
      'Lowercase words joined by dashes. Changing it changes the public URL',
    maxLength: 191,
    example: 'oil-filter-mann',
  })
  @ValidateIf(notUndefined)
  @IsString()
  @MaxLength(191)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must be lowercase letters and digits joined by dashes',
  })
  slug?: string;

  @ApiPropertyOptional({ maxLength: 255, example: 'Oil filter' })
  @ValidateIf(notUndefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ maxLength: 191, example: 'MANN-FILTER' })
  @ValidateIf(notUndefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(191)
  brand?: string;

  @ApiPropertyOptional({ example: 'Spin-on oil filter' })
  @ValidateIf(notUndefined)
  @IsString()
  @IsNotEmpty()
  // TEXT holds 65535 bytes and utf8mb4 is up to 4 bytes per character
  @MaxLength(16000)
  description?: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 0,
    maximum: 99999999.99,
    description: 'null = price on request',
    example: 49.9,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  price?: number | null;

  @ApiPropertyOptional({ minimum: 1, example: 2 })
  @ValidateIf(notUndefined)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @ApiPropertyOptional({
    type: [String],
    description:
      'The whole set of part numbers (not a delta). [] clears it. Numbers that are the same once spaces, dashes, slashes and dots are removed are rejected',
    example: ['0 986 494 105', '1302-7541'],
  })
  @ValidateIf(notUndefined)
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(191, { each: true })
  partNumbers?: string[];

  @ApiPropertyOptional({
    type: [Number],
    description:
      'The whole set of vehicles the part fits (not a delta). [] clears it',
    example: [3, 6],
  })
  @ValidateIf(notUndefined)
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
    description:
      'The whole set of specs (not a delta): name -> text. {} or null clears it',
    example: { width: '142 mm', height: '85 mm' },
  })
  @ValidateIf(notUndefined)
  @Validate(IsSpecsConstraint)
  specs?: Record<string, string> | null;
}
