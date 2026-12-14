import './styles/main.scss';
import { artworksApi } from './api/artworks';
import type { Artwork, GalleryFilters, SortOption } from './types/artwork';
import { loadFavorites, loadFilters, saveFilters, toggleFavorite } from './storage/preferences';
import { debounce } from './utils/debounce';
import { applyFilters, renderCards, renderDetail, renderEmpty, renderError, renderLoading } from './ui/render';

interface AppState {
  artworks: Artwork[];
  filters: GalleryFilters;
  favorites: number[];
  iiifUrl: string;
  loading: boolean;
  error: string | null;
  activeArtworkId: number | null;
  detail: Artwork | null;
  detailLoading: boolean;
  detailError: string | null;
}

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Не найден корневой элемент #app');

app.innerHTML = `
  <header class="site-header">
    <a class="brand" href="#gallery" aria-label="Art Gallery — на главную">
      <span class="brand__mark">AIC</span>
      <span class="brand__text">ART INSTITUTE<br>OF CHICAGO</span>
    </a>
    <div class="header-note">COLLECTION / DIGITAL ARCHIVE</div>
    <div class="header-favorites"><span class="header-favorites__heart">♥</span><span id="favorite-count">0</span><span class="header-favorites__label">избранное</span></div>
  </header>

  <main class="page-shell">
    <section id="gallery-view">
      <div class="hero">
        <div class="hero__copy">
          <span class="eyebrow">THE ART COLLECTION · CHICAGO</span>
          <h1>Искусство<br><em>в деталях.</em></h1>
          <p>Исследуйте коллекцию Art Institute of Chicago: находите знакомые имена, открывайте новые произведения и собирайте собственную галерею.</p>
        </div>
        <div class="hero__stamp" aria-hidden="true"><span>EST.</span><strong>1879</strong><span>CHICAGO</span></div>
      </div>

      <section class="collection-section" aria-labelledby="collection-title">
        <div class="section-heading">
          <div><span class="eyebrow">EXPLORE THE COLLECTION</span><h2 id="collection-title">Коллекция музея</h2></div>
          <p id="results-count" class="results-count" aria-live="polite">Загрузка коллекции…</p>
        </div>

        <div class="filters-panel">
          <div class="search-control">
            <label class="visually-hidden" for="search-input">Поиск произведений искусства</label>
            <span class="search-icon" aria-hidden="true">⌕</span>
            <input id="search-input" type="search" placeholder="Название, автор, эпоха…" autocomplete="off">
            <button id="clear-search" class="clear-search" type="button" aria-label="Очистить поиск" hidden>×</button>
          </div>
          <label class="select-control"><span>Тип искусства</span><select id="classification-filter"><option value="all">Все типы</option></select></label>
          <label class="select-control"><span>Сортировка</span><select id="sort-filter">
            <option value="default">По умолчанию</option>
            <option value="title-asc">Название: А — Я</option>
            <option value="title-desc">Название: Я — А</option>
            <option value="date-asc">Сначала старые</option>
            <option value="date-desc">Сначала новые</option>
          </select></label>
          <div class="checkbox-filters">
            <label class="check-control"><input id="public-domain-filter" type="checkbox"><span class="checkmark"></span><span>Публичное достояние</span></label>
            <label class="check-control"><input id="on-view-filter" type="checkbox"><span class="checkmark"></span><span>Выставлено в музее</span></label>
            <label class="check-control"><input id="favorites-filter" type="checkbox"><span class="checkmark"></span><span>Только избранные</span></label>
          </div>
          <button class="reset-button" type="button" data-action="reset-filters">Сбросить фильтры ↺</button>
        </div>

        <div id="gallery-status" class="gallery-status" aria-live="polite" aria-busy="true"></div>
        <div id="artwork-grid"></div>
        <p class="collection-credit">Данные и изображения предоставлены Art Institute of Chicago. Состав коллекции и доступность изображений зависят от записей музея.</p>
      </section>
    </section>

    <section id="detail-view" hidden aria-live="polite"></section>
  </main>

  <footer class="site-footer"><span>ART GALLERY / STUDENT PROJECT</span><span>POWERED BY ART INSTITUTE OF CHICAGO API</span></footer>
`;

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Не найден элемент ${selector}`);
  return element;
}

const galleryView = requiredElement<HTMLElement>('#gallery-view');
const detailView = requiredElement<HTMLElement>('#detail-view');
const searchInput = requiredElement<HTMLInputElement>('#search-input');
const clearSearchButton = requiredElement<HTMLButtonElement>('#clear-search');
const classificationFilter = requiredElement<HTMLSelectElement>('#classification-filter');
const sortFilter = requiredElement<HTMLSelectElement>('#sort-filter');
const publicDomainFilter = requiredElement<HTMLInputElement>('#public-domain-filter');
const onViewFilter = requiredElement<HTMLInputElement>('#on-view-filter');
const favoritesFilter = requiredElement<HTMLInputElement>('#favorites-filter');
const galleryStatus = requiredElement<HTMLDivElement>('#gallery-status');
const artworkGrid = requiredElement<HTMLDivElement>('#artwork-grid');
const resultsCount = requiredElement<HTMLParagraphElement>('#results-count');
const favoriteCount = requiredElement<HTMLSpanElement>('#favorite-count');

const state: AppState = {
  artworks: [],
  filters: loadFilters(),
  favorites: loadFavorites(),
  iiifUrl: 'https://www.artic.edu/iiif/2',
  loading: false,
  error: null,
  activeArtworkId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
};

let galleryRequestNumber = 0;
let detailRequestNumber = 0;

function syncControls(): void {
  searchInput.value = state.filters.query;
  clearSearchButton.hidden = !state.filters.query;
  classificationFilter.value = state.filters.classification;
  sortFilter.value = state.filters.sort;
  publicDomainFilter.checked = state.filters.onlyPublicDomain;
  onViewFilter.checked = state.filters.onlyOnView;
  favoritesFilter.checked = state.filters.onlyFavorites;
}

function updateClassificationOptions(): void {
  const selected = state.filters.classification;
  const values = [...new Set(
    state.artworks
      .map((artwork) => artwork.classification_title)
      .filter((value): value is string => Boolean(value)),
  )].sort((a, b) => a.localeCompare(b, 'ru'));

  classificationFilter.innerHTML = '<option value="all">Все типы</option>';
  for (const value of values) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    classificationFilter.append(option);
  }

  if (selected !== 'all' && !values.includes(selected)) {
    state.filters.classification = 'all';
    saveFilters(state.filters);
  }
  classificationFilter.value = state.filters.classification;
}

function renderGallery(): void {
  favoriteCount.textContent = String(state.favorites.length);
  galleryStatus.setAttribute('aria-busy', String(state.loading));

  if (state.loading) {
    resultsCount.textContent = 'Загрузка произведений…';
    artworkGrid.innerHTML = renderLoading();
    galleryStatus.textContent = 'Загружаем коллекцию музея';
    return;
  }

  if (state.error) {
    resultsCount.textContent = 'Ошибка загрузки';
    artworkGrid.innerHTML = renderError(state.error);
    galleryStatus.textContent = '';
    return;
  }

  const filtered = applyFilters(state.artworks, state.filters, state.favorites);
  resultsCount.textContent = `Показано произведений: ${filtered.length}`;
  galleryStatus.textContent = '';
  artworkGrid.innerHTML = filtered.length
    ? renderCards(filtered, state.favorites, state.iiifUrl)
    : renderEmpty();
}

function renderDetailView(): void {
  if (state.activeArtworkId === null) return;

  favoriteCount.textContent = String(state.favorites.length);
  if (state.detailLoading) {
    detailView.innerHTML = `<div class="detail-loading"><div class="detail-loading__image"></div><div class="detail-loading__text">Загружаем информацию о произведении…</div></div>`;
    return;
  }

  if (state.detailError) {
    detailView.innerHTML = renderError(state.detailError, true);
    return;
  }

  if (state.detail) {
    detailView.innerHTML = renderDetail(state.detail, state.iiifUrl, state.favorites);
  }
}

function renderApp(): void {
  const isDetailOpen = state.activeArtworkId !== null;
  galleryView.hidden = isDetailOpen;
  detailView.hidden = !isDetailOpen;

  if (isDetailOpen) renderDetailView();
  else renderGallery();
}

async function loadArtworks(query: string): Promise<void> {
  const requestNumber = ++galleryRequestNumber;
  state.loading = true;
  state.error = null;
  renderGallery();

  try {
    const response = query.trim()
      ? await artworksApi.search(query.trim())
      : await artworksApi.getGallery();

    if (requestNumber !== galleryRequestNumber) return;
    state.artworks = response.data;
    state.iiifUrl = response.config?.iiif_url ?? state.iiifUrl;
    state.loading = false;
    state.error = null;
    updateClassificationOptions();
    renderGallery();
  } catch (error) {
    if (requestNumber !== galleryRequestNumber) return;
    state.loading = false;
    state.error = error instanceof Error ? error.message : 'Неизвестная ошибка';
    renderGallery();
  }
}

async function loadArtworkDetails(id: number): Promise<void> {
  const requestNumber = ++detailRequestNumber;
  state.activeArtworkId = id;
  state.detail = null;
  state.detailLoading = true;
  state.detailError = null;
  renderApp();

  try {
    const response = await artworksApi.getById(id);
    if (requestNumber !== detailRequestNumber) return;
    state.detail = response.data;
    state.iiifUrl = response.config?.iiif_url ?? state.iiifUrl;
    state.detailLoading = false;
    renderDetailView();
  } catch (error) {
    if (requestNumber !== detailRequestNumber) return;
    state.detailLoading = false;
    state.detailError = error instanceof Error ? error.message : 'Неизвестная ошибка';
    renderDetailView();
  }
}

const debouncedSearch = debounce((query: string): void => {
  void loadArtworks(query);
}, 350);

searchInput.addEventListener('input', () => {
  state.filters.query = searchInput.value;
  clearSearchButton.hidden = !state.filters.query;
  saveFilters(state.filters);
  debouncedSearch(state.filters.query);
});

clearSearchButton.addEventListener('click', () => {
  debouncedSearch.cancel();
  state.filters.query = '';
  searchInput.value = '';
  clearSearchButton.hidden = true;
  saveFilters(state.filters);
  void loadArtworks('');
});

classificationFilter.addEventListener('change', () => {
  state.filters.classification = classificationFilter.value;
  saveFilters(state.filters);
  renderGallery();
});

sortFilter.addEventListener('change', () => {
  state.filters.sort = sortFilter.value as SortOption;
  saveFilters(state.filters);
  renderGallery();
});

publicDomainFilter.addEventListener('change', () => {
  state.filters.onlyPublicDomain = publicDomainFilter.checked;
  saveFilters(state.filters);
  renderGallery();
});

onViewFilter.addEventListener('change', () => {
  state.filters.onlyOnView = onViewFilter.checked;
  saveFilters(state.filters);
  renderGallery();
});

favoritesFilter.addEventListener('change', () => {
  state.filters.onlyFavorites = favoritesFilter.checked;
  saveFilters(state.filters);
  renderGallery();
});

function resetFilters(): void {
  debouncedSearch.cancel();
  state.filters = {
    query: '',
    classification: 'all',
    sort: 'default',
    onlyPublicDomain: false,
    onlyOnView: false,
    onlyFavorites: false,
  };
  saveFilters(state.filters);
  syncControls();
  void loadArtworks('');
}

app.addEventListener('click', (event: MouseEvent) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const button = target.closest<HTMLButtonElement>('[data-action]');
  if (!button) return;

  const action = button.dataset.action;
  const id = Number(button.dataset.id);

  switch (action) {
    case 'open-detail':
      if (Number.isInteger(id) && id > 0) void loadArtworkDetails(id);
      break;
    case 'back-gallery':
      state.activeArtworkId = null;
      state.detail = null;
      state.detailError = null;
      renderApp();
      break;
    case 'toggle-favorite':
      if (Number.isInteger(id) && id > 0) {
        state.favorites = toggleFavorite(id);
        renderApp();
      }
      break;
    case 'retry':
      if (state.activeArtworkId !== null) void loadArtworkDetails(state.activeArtworkId);
      else void loadArtworks(state.filters.query);
      break;
    case 'reset-filters':
      resetFilters();
      break;
  }
});

syncControls();
void loadArtworks(state.filters.query);
