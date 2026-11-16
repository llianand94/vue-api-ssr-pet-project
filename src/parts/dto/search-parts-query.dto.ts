import { PartsQueryDto } from './parts-query.dto.js';

export class SearchPartsQueryDto extends PartsQueryDto {
  q?: string;
}
