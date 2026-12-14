import type { Artwork, GalleryFilters } from '../types/artwork';
import { getImageUrl } from '../api/artworks';

export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function cleanDescription(value: string | null | undefined): string {
  return (value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function renderLoading(): string {
  return `
    <div class="art-grid" aria-label="Загрузка произведений">
      ${Array.from({ length: 8 }, () => '<div class="skeleton-card"><div class="skeleton-card__image"></div><div class="skeleton-card__line"></div><div class="skeleton-card__line skeleton-card__line--short"></div></div>').join('')}
    </div>
  `;
}

export function renderError(message: string, detail = false): string {
  return `
    <div class="state-panel state-panel--error" role="alert">
      <span class="eyebrow">Что-то пошло не так</span>
      <h2>Не удалось загрузить данные</h2>
      <p>${escapeHtml(message)}</p>
      <button class="button button--dark" type="button" data-action="retry">Повторить запрос</button>
      ${detail ? '<button class="text-button" type="button" data-action="back-gallery">Вернуться в галерею</button>' : ''}
    </div>
  `;
}

export function renderEmpty(): string {
  return `
    <div class="state-panel">
      <span class="eyebrow">Ничего не найдено</span>
      <h2>В этой части коллекции пока пусто</h2>
      <p>Измените поисковый запрос или сбросьте один из фильтров.</p>
      <button class="button button--outline" type="button" data-action="reset-filters">Сбросить фильтры</button>
    </div>
  `;
}

export function renderCards(
  artworks: Artwork[],
  favorites: number[],
  iiifUrl: string,
): string {
  return `
    <div class="art-grid">
      ${artworks.map((artwork) => {
        const title = artwork.title ?? 'Без названия';
        const imageUrl = getImageUrl(iiifUrl, artwork.image_id, 400);
        const isFavorite = favorites.includes(artwork.id);
        const artist = artwork.artist_title ?? 'Автор не указан';
        const date = artwork.date_display ?? 'Дата неизвестна';
        const image = imageUrl
          ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}" loading="lazy" decoding="async">`
          : '<div class="art-card__no-image">Изображение недоступно</div>';

        return `
          <article class="art-card">
            <button
              class="favorite-button ${isFavorite ? 'is-active' : ''}"
              type="button"
              data-action="toggle-favorite"
              data-id="${artwork.id}"
              aria-label="${isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}"
              aria-pressed="${isFavorite}"
            >${isFavorite ? '♥' : '♡'}</button>
            <button class="art-card__open" type="button" data-action="open-detail" data-id="${artwork.id}">
              <span class="art-card__image">${image}</span>
              <span class="art-card__body">
                <span class="art-card__classification">${escapeHtml(artwork.classification_title ?? 'Коллекция музея')}</span>
                <span class="art-card__title">${escapeHtml(title)}</span>
                <span class="art-card__artist">${escapeHtml(artist)}</span>
                <span class="art-card__date">${escapeHtml(date)}</span>
              </span>
            </button>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

export function renderDetail(
  artwork: Artwork,
  iiifUrl: string,
  favorites: number[],
): string {
  const imageUrl = getImageUrl(iiifUrl, artwork.image_id, 843);
  const isFavorite = favorites.includes(artwork.id);
  const title = artwork.title ?? 'Без названия';
  const description = cleanDescription(artwork.description ?? artwork.short_description);
  const artist = artwork.artist_display ?? artwork.artist_title ?? 'Автор не указан';
  const metadata: Array<[string, string | number | null | undefined]> = [
    ['Автор', artist],
    ['Дата создания', artwork.date_display],
    ['Место создания', artwork.place_of_origin],
    ['Тип произведения', artwork.classification_title],
    ['Материалы и техника', artwork.medium_display],
    ['Размеры', artwork.dimensions],
    ['Зал музея', artwork.gallery_title],
    ['Инвентарный номер', artwork.main_reference_number],
    ['Источник поступления', artwork.credit_line],
  ];

  return `
    <div class="detail-toolbar">
      <button class="text-button" type="button" data-action="back-gallery">← Назад в галерею</button>
      <button
        class="button ${isFavorite ? 'button--favorite' : 'button--outline'}"
        type="button"
        data-action="toggle-favorite"
        data-id="${artwork.id}"
        aria-pressed="${isFavorite}"
      >${isFavorite ? '♥ В избранном' : '♡ В избранное'}</button>
    </div>
    <article class="detail-layout">
      <div class="detail-image-wrap">
        ${imageUrl
          ? `<img class="detail-image" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}">`
          : '<div class="detail-no-image">Изображение недоступно</div>'}
      </div>
      <div class="detail-content">
        <span class="eyebrow">Art Institute of Chicago · ${escapeHtml(artwork.classification_title ?? 'Коллекция')}</span>
        <h1>${escapeHtml(title)}</h1>
        <p class="detail-artist">${escapeHtml(artist)}</p>
        ${description ? `<div class="detail-description">${escapeHtml(description)}</div>` : '<p class="muted">Описание для этого произведения не предоставлено.</p>'}
        <dl class="metadata-list">
          ${metadata.map(([label, value]) => value
            ? `<div class="metadata-row"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`
            : '').join('')}
          <div class="metadata-row"><dt>Публичное достояние</dt><dd>${artwork.is_public_domain ? 'Да' : 'Нет / не указано'}</dd></div>
          <div class="metadata-row"><dt>Экспонируется сейчас</dt><dd>${artwork.is_on_view ? 'Да' : 'Нет'}</dd></div>
        </dl>
        <a class="museum-link" href="https://www.artic.edu/artworks/${artwork.id}" target="_blank" rel="noreferrer">Открыть запись на сайте музея ↗</a>
      </div>
    </article>
  `;
}

export function applyFilters(
  artworks: Artwork[],
  filters: GalleryFilters,
  favorites: number[],
): Artwork[] {
  let result = [...artworks];

  if (filters.classification !== 'all') {
    result = result.filter((item) => item.classification_title === filters.classification);
  }
  if (filters.onlyPublicDomain) {
    result = result.filter((item) => item.is_public_domain === true);
  }
  if (filters.onlyOnView) {
    result = result.filter((item) => item.is_on_view === true);
  }
  if (filters.onlyFavorites) {
    result = result.filter((item) => favorites.includes(item.id));
  }

  switch (filters.sort) {
    case 'title-asc':
      result.sort((a, b) => (a.title ?? '').localeCompare(b.title ?? '', 'ru'));
      break;
    case 'title-desc':
      result.sort((a, b) => (b.title ?? '').localeCompare(a.title ?? '', 'ru'));
      break;
    case 'date-asc':
      result.sort((a, b) => (a.date_start ?? Number.MAX_SAFE_INTEGER) - (b.date_start ?? Number.MAX_SAFE_INTEGER));
      break;
    case 'date-desc':
      result.sort((a, b) => (b.date_start ?? Number.MIN_SAFE_INTEGER) - (a.date_start ?? Number.MIN_SAFE_INTEGER));
      break;
    case 'default':
      break;
  }

  return result;
}
