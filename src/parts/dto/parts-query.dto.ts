import { IsOptional, IsString, MaxLength } from 'class-validator';

// Query strings: every value is a string (or an array if the param is repeated).
// The decorators only check type and length; page, limit and vehicleId are
// parsed leniently in the service (bad values fall back to defaults).
export class PartsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  make?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  vehicleId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  page?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  limit?: string;
}
