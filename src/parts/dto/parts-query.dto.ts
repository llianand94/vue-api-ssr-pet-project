export class PartsQueryDto {
  category?: string;
  make?: string;
  model?: string;
  vehicleId?: string;
  // @Number()
  page?: string;
  // @toNumber()
  limit?: string;
}