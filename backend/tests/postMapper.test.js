import test from 'node:test'
import assert from 'node:assert/strict'
import {
  estimateReadingTime,
  mapDbPostToAdminDto,
  mapDbPostToDto,
  normalizeLocale,
  selectLocalizedTranslation,
} from '../src/services/postMapper.js'

test('normalizeLocale defaults unknown locales to en', () => {
  assert.equal(normalizeLocale('VI'), 'vi')
  assert.equal(normalizeLocale('en'), 'en')
  assert.equal(normalizeLocale('fr'), 'en')
  assert.equal(normalizeLocale(undefined), 'en')
})

test('selectLocalizedTranslation prefers requested locale when non-empty, else falls back to en', () => {
  const translations = [
    { locale: 'en', title: 'English Title', summary: 'EN', content: 'Hello world', reading_time_minutes: 1 },
    { locale: 'vi', title: 'Tiêu đề Việt', summary: 'VI', content: '   ', reading_time_minutes: 1 },
  ]

  const fallback = selectLocalizedTranslation(translations, 'vi')
  assert.equal(fallback.locale, 'en')
  assert.equal(fallback.title, 'English Title')

  const populatedTranslations = [
    { locale: 'en', title: 'English Title', summary: 'EN', content: 'Hello world', reading_time_minutes: 1 },
    { locale: 'vi', title: 'Tiêu đề Việt', summary: 'VI', content: 'Xin chào', reading_time_minutes: 1 },
  ]
  const preferred = selectLocalizedTranslation(populatedTranslations, 'vi')
  assert.equal(preferred.locale, 'vi')
  assert.equal(preferred.title, 'Tiêu đề Việt')
})

test('mapDbPostToDto returns Post contract fields and interaction counts', () => {
  const row = {
    id: 'uuid-1',
    translation_key: 'posts:array',
    slug: 'array-list',
    source: 'posts',
    category: 'dsa',
    tags: ['dsa', 'fundamentals'],
    author_id: 'author-1',
    author_label: 'giang',
    series_id: '',
    status: 'published',
    cover_image: 'https://example.com/cover.png',
    canonical_url: '',
    view_count: 42,
    like_count: 7,
    published_at: '2026-04-16',
    updated_at: '2026-04-17T10:00:00Z',
    post_translations: [
      {
        locale: 'en',
        title: 'Array vs List',
        summary: 'Short summary',
        content: 'word '.repeat(250),
        reading_time_minutes: 2,
      },
    ],
  }

  const dto = mapDbPostToDto(row, 'en', {
    commentCount: 3,
    hasLiked: true,
    hasBookmarked: false,
  })

  assert.equal(dto.slug, 'array-list')
  assert.equal(dto.locale, 'en')
  assert.equal(dto.authorId, 'giang')
  assert.equal(dto.updatedAt, '2026-04-17')
  assert.equal(dto.viewCount, 42)
  assert.equal(dto.likeCount, 7)
  assert.equal(dto.commentCount, 3)
  assert.equal(dto.hasLiked, true)
  assert.equal(dto.hasBookmarked, false)
  assert.equal(estimateReadingTime('hello world'), 1)
})

test('mapDbPostToAdminDto exposes all locale translations keyed by locale', () => {
  const adminDto = mapDbPostToAdminDto({
    id: 'uuid-2',
    slug: 'oop-design',
    translation_key: 'posts:oop_design',
    source: 'posts',
    category: 'oop',
    tags: ['oop'],
    status: 'draft',
    post_translations: [
      { locale: 'en', title: 'OOP Design', summary: 'EN', content: 'Body EN', reading_time_minutes: 1 },
      { locale: 'vi', title: 'Thiết kế OOP', summary: 'VI', content: 'Body VI', reading_time_minutes: 1 },
    ],
  })

  assert.equal(adminDto.translations.en.title, 'OOP Design')
  assert.equal(adminDto.translations.vi.title, 'Thiết kế OOP')
})
