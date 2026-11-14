import { PAGE_SIZES } from "../config/index.js";
import { PartDto } from "./part.dto.js";

export type PageSize = (typeof PAGE_SIZES)[number];

export interface PartsPageDto {
  items: Array<PartDto>;
  total: number;
  page: number;
  pageSize: PageSize;
}
