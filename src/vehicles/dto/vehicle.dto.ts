export class VehicleDto {
  id!: number;
  make!: string;
  makeSlug!: string;
  model!: string;
  modelSlug!: string;
  // generation / body code, for example "VII" or "F30"
  generation!: string;
  yearFrom!: number;
  // null = still in production
  yearTo!: number | null;
  engine!: string;
}
