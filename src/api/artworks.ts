import { request, type ApiResponse } from './client';
import type { Artwork } from '../types/artwork';

// Browser requests go to the local Vite server; Vite forwards them to api.artic.edu.
const API_BASE = '/aic-api/api/v1';
export const PAGE_SIZE = 24;

const LIST_FIELDS = [
  'id',
  'title',
  'image_id',
  'artist_title',
  'artist_display',
  'date_display',
  'date_start',
  'classification_title',
  'medium_display',
  'is_public_domain',
  'is_on_view',
].join(',');

const DETAIL_FIELDS = [
  LIST_FIELDS,
  'description',
  'short_description',
  'dimensions',
  'place_of_origin',
  'credit_line',
  'gallery_title',
  'main_reference_number',
].join(',');

export const artworksApi = {
  getGallery(): Promise<ApiResponse<Artwork[]>> {
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      page: '1',
      fields: LIST_FIELDS,
    });

    return request<Artwork[]>(`${API_BASE}/artworks?${params.toString()}`);
  },

  search(query: string): Promise<ApiResponse<Artwork[]>> {
    const params = new URLSearchParams({
      q: query,
      size: String(PAGE_SIZE),
      from: '0',
      fields: LIST_FIELDS,
    });

    return request<Artwork[]>(`${API_BASE}/artworks/search?${params.toString()}`);
  },

  getById(id: number): Promise<ApiResponse<Artwork>> {
    const params = new URLSearchParams({ fields: DETAIL_FIELDS });
    return request<Artwork>(`${API_BASE}/artworks/${id}?${params.toString()}`);
  },
};

export function getImageUrl(
  iiifBase: string,
  imageId: string | null | undefined,
  width: 400 | 843 = 400,
): string | null {
  if (!imageId || !iiifBase) return null;

  const base = iiifBase.replace(/\/$/, '');
  return `${base}/${encodeURIComponent(imageId)}/full/${width},/0/default.jpg`;
}
