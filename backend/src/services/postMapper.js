const DEFAULT_LOCALE = 'en'
const SUPPORTED_LOCALES = new Set(['en', 'vi'])

export function normalizeLocale(locale) {
  const normalized = String(locale ?? '').trim().toLowerCase()
  return SUPPORTED_LOCALES.has(normalized) ? normalized : DEFAULT_LOCALE
}

export function estimateReadingTime(content) {
  const words = String(content ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  return Math.max(Math.ceil(words / 220), 1)
}

function hasRenderableContent(translation) {
  return typeof translation?.content === 'string' && translation.content.trim().length > 0
}

export function selectLocalizedTranslation(translations = [], preferredLocale = DEFAULT_LOCALE) {
  const normalizedLocale = normalizeLocale(preferredLocale)
  const byLocale = new Map(translations.map((item) => [normalizeLocale(item.locale), item]))

  const preferred = byLocale.get(normalizedLocale)
  if (preferred && hasRenderableContent(preferred)) {
    return preferred
  }

  const english = byLocale.get(DEFAULT_LOCALE)
  if (english && hasRenderableContent(english)) {
    return english
  }

  return preferred || english || translations[0] || null
}

export function mapDbPostToDto(row, preferredLocale = DEFAULT_LOCALE, extras = {}) {
  const translations = Array.isArray(row.post_translations) ? row.post_translations : []
  const selected = selectLocalizedTranslation(translations, preferredLocale)
  const content = selected?.content ?? ''

  return {
    id: row.id,
    slug: row.slug,
    translationKey: row.translation_key,
    locale: selected?.locale ?? normalizeLocale(preferredLocale),
    title: selected?.title ?? row.slug,
    summary: selected?.summary ?? '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    category: row.category || 'software-engineering',
    authorId: row.author_label || row.author_id || 'admin',
    seriesId: row.series_id || '',
    status: row.status,
    publishedAt: row.published_at,
    updatedAt: String(row.updated_at || row.published_at || '').slice(0, 10),
    coverImage: row.cover_image || '',
    canonicalUrl: row.canonical_url || '',
    source: row.source || 'posts',
    content,
    readingTimeMinutes: selected?.reading_time_minutes || estimateReadingTime(content),
    viewCount: Number(row.view_count ?? 0),
    likeCount: Number(row.like_count ?? 0),
    ...(extras.commentCount !== undefined ? { commentCount: extras.commentCount } : {}),
    ...(extras.hasLiked !== undefined ? { hasLiked: extras.hasLiked } : {}),
    ...(extras.hasBookmarked !== undefined ? { hasBookmarked: extras.hasBookmarked } : {}),
  }
}

export function mapDbPostToAdminDto(row) {
  const translations = Array.isArray(row.post_translations) ? row.post_translations : []
  const byLocale = {}

  for (const t of translations) {
    byLocale[t.locale] = {
      title: t.title,
      summary: t.summary,
      content: t.content,
      readingTimeMinutes: t.reading_time_minutes,
      updatedAt: t.updated_at,
    }
  }

  return {
    id: row.id,
    slug: row.slug,
    translationKey: row.translation_key,
    source: row.source,
    category: row.category,
    tags: Array.isArray(row.tags) ? row.tags : [],
    authorId: row.author_id,
    authorLabel: row.author_label,
    seriesId: row.series_id || '',
    status: row.status,
    coverImage: row.cover_image || '',
    canonicalUrl: row.canonical_url || '',
    viewCount: Number(row.view_count ?? 0),
    likeCount: Number(row.like_count ?? 0),
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    translations: byLocale,
  }
}
