export interface Artwork {
  id: number;
  title: string | null;
  image_id?: string | null;
  artist_title?: string | null;
  artist_display?: string | null;
  date_display?: string | null;
  date_start?: number | null;
  medium_display?: string | null;
  dimensions?: string | null;
  description?: string | null;
  short_description?: string | null;
  place_of_origin?: string | null;
  credit_line?: string | null;
  gallery_title?: string | null;
  main_reference_number?: string | null;
  classification_title?: string | null;
  is_public_domain?: boolean | null;
  is_on_view?: boolean | null;
}

export type SortOption =
  | 'default'
  | 'title-asc'
  | 'title-desc'
  | 'date-asc'
  | 'date-desc';

export interface GalleryFilters {
  query: string;
  classification: string;
  sort: SortOption;
  onlyPublicDomain: boolean;
  onlyOnView: boolean;
  onlyFavorites: boolean;
}

export interface Pagination {
  total: number;
  limit: number;
  offset: number;
  current_page?: number;
  total_pages?: number;
}
