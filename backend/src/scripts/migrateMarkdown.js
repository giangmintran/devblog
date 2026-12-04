import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getSupabaseAdmin } from '../config/supabase.js'
import { estimateReadingTime } from '../services/postMapper.js'
import { getRandomUnsplashCover } from '../services/unsplashService.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../../..')
const CONTENT_ROOT = path.join(REPO_ROOT, 'frontend', 'src', 'content')
const SOURCES = ['posts', 'dev-life', 'blog']

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

function stripMarkdown(markdown) {
  return String(markdown)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^-{3,}$/gm, '')
    .replace(/[*_~|]/g, '')
    .replace(/\p{Emoji_Presentation}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseFrontMatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!match) {
    return { attributes: {}, body: raw }
  }

  const attributes = {}
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':')
    if (idx === -1) continue

    const key = line.slice(0, idx).trim()
    const rawValue = line.slice(idx + 1).trim()
    if (!key) continue

    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      attributes[key] = rawValue
        .slice(1, -1)
        .split(',')
        .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean)
    } else {
      attributes[key] = rawValue.replace(/^['"]|['"]$/g, '')
    }
  }

  return { attributes, body: match[2] }
}

function extractTitleAndSummary(content) {
  const lines = content.split(/\r?\n/).map((line) => line.trim())
  let derivedTitle = ''
  for (const line of lines) {
    const match = line.match(/^#\s+(.+)$/)
    if (match) {
      derivedTitle = stripMarkdown(match[1].trim())
      break
    }
  }

  const paragraphLines = lines.filter(
    (line) =>
      line &&
      !line.startsWith('#') &&
      !line.startsWith('---') &&
      !line.startsWith('```'),
  )
  const derivedSummary = stripMarkdown(paragraphLines.join(' ')).slice(0, 300)
  return { derivedTitle, derivedSummary }
}

function parseLocalizedStem(fileStem) {
  const match = String(fileStem).match(/^(.*)\.(en|vi)$/i)
  if (!match) {
    return { canonicalStem: String(fileStem), locale: 'en' }
  }
  return { canonicalStem: match[1], locale: match[2].toLowerCase() }
}

function toDateString(value, fallback = '2026-04-01') {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return fallback
  return date.toISOString().slice(0, 10)
}

async function readJsonSafe(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8')
    return JSON.parse(raw)
  } catch {
    return null
  }
}

async function collectMarkdownPosts() {
  const groups = new Map()

  for (const source of SOURCES) {
    const dirPath = path.join(CONTENT_ROOT, source)
    let entries = []
    try {
      entries = await fs.readdir(dirPath, { withFileTypes: true })
    } catch {
      continue
    }

    const dataJson = await readJsonSafe(path.join(dirPath, 'data.json'))
    const metaByFile = new Map((dataJson?.posts || []).map((entry) => [entry.file, entry]))

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue

      const fileStem = entry.name.slice(0, -3)
      const { canonicalStem, locale } = parseLocalizedStem(fileStem)
      const canonicalFileName = `${canonicalStem}.md`
      const translationKey = `${source}:${canonicalStem}`
      const jsonMeta = metaByFile.get(canonicalFileName) || metaByFile.get(entry.name) || {}

      const raw = await fs.readFile(path.join(dirPath, entry.name), 'utf8')
      const { attributes, body } = parseFrontMatter(raw)
      const { derivedTitle, derivedSummary } = extractTitleAndSummary(body)

      const title = String(attributes.title ?? jsonMeta.title ?? derivedTitle ?? canonicalStem)
      const rawSummary = String(
        attributes.summary ?? jsonMeta.summary ?? derivedSummary ?? stripMarkdown(body).slice(0, 100),
      )
      const summary = rawSummary.length > 100 ? `${rawSummary.slice(0, 100).trimEnd()}…` : rawSummary
      const slug = String(attributes.slug ?? jsonMeta.slug ?? slugify(title || canonicalStem))

      const rawCover = String(attributes.coverImage || '')
      const externalCoverUrl = /^https?:\/\//i.test(rawCover) ? rawCover : ''

      if (!groups.has(translationKey)) {
        const rawStatus = attributes.status ?? jsonMeta.status
        const status = rawStatus === 'draft' || rawStatus === 'archived' ? rawStatus : 'published'
        const tags = Array.isArray(attributes.tags)
          ? attributes.tags.map(String)
          : Array.isArray(jsonMeta.tags)
            ? jsonMeta.tags.map(String)
            : []

        groups.set(translationKey, {
          translationKey,
          slug,
          source,
          category: String(attributes.category ?? jsonMeta.category ?? 'software-engineering'),
          tags,
          authorLabel: String(attributes.authorId ?? jsonMeta.authorId ?? 'admin'),
          seriesId: String(attributes.seriesId ?? jsonMeta.seriesId ?? ''),
          status,
          publishedAt: toDateString(attributes.publishedAt ?? jsonMeta.publishedAt ?? '2026-04-01'),
          canonicalUrl: String(attributes.canonicalUrl ?? jsonMeta.canonicalUrl ?? ''),
          coverImage: externalCoverUrl || getRandomUnsplashCover({ source }),
          translations: {},
        })
      }

      const group = groups.get(translationKey)
      group.translations[locale] = {
        title,
        summary,
        content: body,
        readingTimeMinutes: estimateReadingTime(body),
      }
    }
  }

  return [...groups.values()]
}

async function run() {
  const dryRun = process.argv.includes('--dry-run')
  const posts = await collectMarkdownPosts()

  console.log(`Discovered ${posts.length} bilingual/localized markdown post groups.`)

  if (dryRun) {
    for (const post of posts) {
      const locales = Object.keys(post.translations).join(', ')
      console.log(
        `[DRY RUN] ${post.translationKey} -> slug="${post.slug}" locales=[${locales}] cover=${post.coverImage}`,
      )
    }
    return
  }

  const supabase = getSupabaseAdmin()

  for (const post of posts) {
    const { data: upsertedPost, error: postError } = await supabase
      .from('posts')
      .upsert(
        {
          translation_key: post.translationKey,
          slug: post.slug,
          source: post.source,
          category: post.category,
          tags: post.tags,
          author_label: post.authorLabel,
          series_id: post.seriesId,
          status: post.status,
          cover_image: post.coverImage,
          canonical_url: post.canonicalUrl,
          published_at: post.publishedAt,
        },
        { onConflict: 'translation_key' },
      )
      .select('id')
      .single()

    if (postError) {
      throw new Error(`Failed upserting post ${post.translationKey}: ${postError.message}`)
    }

    const translationRows = Object.entries(post.translations).map(([locale, t]) => ({
      post_id: upsertedPost.id,
      locale,
      title: t.title,
      summary: t.summary,
      content: t.content,
      reading_time_minutes: t.readingTimeMinutes,
    }))

    const { error: transError } = await supabase
      .from('post_translations')
      .upsert(translationRows, { onConflict: 'post_id,locale' })

    if (transError) {
      throw new Error(`Failed upserting translations for ${post.translationKey}: ${transError.message}`)
    }

    console.log(`Migrated ${post.translationKey} (${Object.keys(post.translations).join(', ')})`)
  }

  console.log('Migration complete.')
}

run().catch((err) => {
  console.error('[Migration Error]', err)
  process.exitCode = 1
})
