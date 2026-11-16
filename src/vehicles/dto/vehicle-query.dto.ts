import { IsOptional, IsString, MaxLength } from 'class-validator';

// query string of GET /vehicles; both fields are optional filters
export class VehicleQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  make?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;
}
