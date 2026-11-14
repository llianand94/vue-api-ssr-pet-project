export interface PartDto {
  id: number;
  slug: string;
  name: string;
  brand: string;
  description: string;
  partNumber: string; // first part's Id
  price: number | null;
  categorySlug: string; // cetegory ref 
}
