import type { GalleryFilters } from '../types/artwork';

const FILTERS_KEY = 'aic-gallery-filters-v1';
const FAVORITES_KEY = 'aic-gallery-favorites-v1';

export const DEFAULT_FILTERS: GalleryFilters = {
  query: '',
  classification: 'all',
  sort: 'default',
  onlyPublicDomain: false,
  onlyOnView: false,
  onlyFavorites: false,
};

export function loadFilters(): GalleryFilters {
  try {
    const raw = localStorage.getItem(FILTERS_KEY);
    if (!raw) return { ...DEFAULT_FILTERS };

    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return { ...DEFAULT_FILTERS };

    const saved = value as Partial<GalleryFilters>;
    const validSorts: GalleryFilters['sort'][] = [
      'default', 'title-asc', 'title-desc', 'date-asc', 'date-desc',
    ];

    return {
      query: typeof saved.query === 'string' ? saved.query : DEFAULT_FILTERS.query,
      classification: typeof saved.classification === 'string'
        ? saved.classification
        : DEFAULT_FILTERS.classification,
      sort: validSorts.includes(saved.sort as GalleryFilters['sort'])
        ? (saved.sort as GalleryFilters['sort'])
        : DEFAULT_FILTERS.sort,
      onlyPublicDomain: saved.onlyPublicDomain === true,
      onlyOnView: saved.onlyOnView === true,
      onlyFavorites: saved.onlyFavorites === true,
    };
  } catch {
    return { ...DEFAULT_FILTERS };
  }
}

export function saveFilters(filters: GalleryFilters): void {
  try {
    localStorage.setItem(FILTERS_KEY, JSON.stringify(filters));
  } catch {
    // The gallery remains usable when browser storage is unavailable.
  }
}

export function loadFavorites(): number[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];

    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((id: unknown): id is number => Number.isInteger(id));
  } catch {
    return [];
  }
}

export function saveFavorites(ids: number[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // The gallery remains usable when browser storage is unavailable.
  }
}

export function toggleFavorite(id: number): number[] {
  const current = loadFavorites();
  const next = current.includes(id)
    ? current.filter((favoriteId) => favoriteId !== id)
    : [...current, id];
  saveFavorites(next);
  return next;
}
