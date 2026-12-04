import { getSupabaseAdmin } from '../config/supabase.js'
import { AppError } from '../middleware/errorHandler.js'
import { getRandomUnsplashCover } from './unsplashService.js'
import {
  estimateReadingTime,
  mapDbPostToAdminDto,
  mapDbPostToDto,
  normalizeLocale,
} from './postMapper.js'

const POST_WITH_TRANSLATIONS_SELECT = `
  id,
  translation_key,
  slug,
  source,
  category,
  tags,
  author_id,
  author_label,
  series_id,
  status,
  cover_image,
  canonical_url,
  view_count,
  like_count,
  published_at,
  created_at,
  updated_at,
  post_translations (
    id,
    locale,
    title,
    summary,
    content,
    reading_time_minutes,
    updated_at
  )
`

export function createPostService({ getClient = getSupabaseAdmin } = {}) {
  async function listPublishedPosts({ locale = 'en', source, tag, category, search } = {}) {
    const supabase = getClient()
    const preferredLocale = normalizeLocale(locale)

    let query = supabase
      .from('posts')
      .select(POST_WITH_TRANSLATIONS_SELECT)
      .eq('status', 'published')
      .order('published_at', { ascending: false })

    if (source) {
      query = query.eq('source', source)
    }

    if (category) {
      query = query.eq('category', category)
    }

    const { data, error } = await query
    if (error) {
      throw new AppError(500, 'Failed to fetch posts from Supabase', error.message)
    }

    let mapped = (data || []).map((row) => mapDbPostToDto(row, preferredLocale))

    if (tag) {
      const normalizedTag = tag.trim().toLowerCase()
      mapped = mapped.filter((post) =>
        post.tags.some((item) => item.toLowerCase() === normalizedTag),
      )
    }

    if (search) {
      const normalizedSearch = search.trim().toLowerCase()
      mapped = mapped.filter((post) => {
        const haystack = [post.title, post.summary, post.tags.join(' ')].join(' ').toLowerCase()
        return haystack.includes(normalizedSearch)
      })
    }

    return mapped
  }

  async function getPublishedPostBySlug(slug, { locale = 'en', userId = null, visitorId = '' } = {}) {
    const supabase = getClient()
    const preferredLocale = normalizeLocale(locale)

    const { data: row, error } = await supabase
      .from('posts')
      .select(POST_WITH_TRANSLATIONS_SELECT)
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle()

    if (error) {
      throw new AppError(500, 'Failed to fetch post from Supabase', error.message)
    }

    if (!row) {
      return null
    }

    const [{ count: commentCount }, hasLiked, hasBookmarked] = await Promise.all([
      supabase
        .from('comments')
        .select('id', { count: 'exact', head: true })
        .eq('post_id', row.id)
        .eq('status', 'visible'),
      checkHasLiked(supabase, row.id, { userId, visitorId }),
      checkHasBookmarked(supabase, row.id, userId),
    ])

    return mapDbPostToDto(row, preferredLocale, {
      commentCount: commentCount ?? 0,
      hasLiked,
      hasBookmarked,
    })
  }

  async function getPopularTags({ locale = 'en' } = {}) {
    const posts = await listPublishedPosts({ locale })
    const counts = new Map()

    for (const post of posts) {
      for (const tag of post.tags) {
        const key = tag.toLowerCase()
        const current = counts.get(key)
        if (current) {
          current.count += 1
        } else {
          counts.set(key, { tag, count: 1 })
        }
      }
    }

    return [...counts.values()].sort((a, b) => b.count - a.count)
  }

  async function listAdminPosts() {
    const supabase = getClient()
    const { data, error } = await supabase
      .from('posts')
      .select(POST_WITH_TRANSLATIONS_SELECT)
      .order('updated_at', { ascending: false })

    if (error) {
      throw new AppError(500, 'Failed to load admin posts', error.message)
    }

    return (data || []).map(mapDbPostToAdminDto)
  }

  async function getAdminPostById(id) {
    const supabase = getClient()
    const { data, error } = await supabase
      .from('posts')
      .select(POST_WITH_TRANSLATIONS_SELECT)
      .eq('id', id)
      .maybeSingle()

    if (error) {
      throw new AppError(500, 'Failed to fetch post', error.message)
    }
    if (!data) {
      throw new AppError(404, 'Post not found')
    }

    return mapDbPostToAdminDto(data)
  }

  async function createAdminPost(payload, authorProfile) {
    const supabase = getClient()
    const translationKey = payload.translationKey || `${payload.source}:${payload.slug}`
    const publishedAt = payload.publishedAt || new Date().toISOString().slice(0, 10)
    const coverImage =
      payload.coverImage?.trim() || getRandomUnsplashCover({ source: payload.source })

    const { data: inserted, error: insertError } = await supabase
      .from('posts')
      .insert({
        slug: payload.slug,
        translation_key: translationKey,
        source: payload.source,
        category: payload.category,
        tags: payload.tags,
        author_id: authorProfile?.id || null,
        author_label: authorProfile?.display_name || authorProfile?.email || 'admin',
        series_id: payload.seriesId || '',
        status: payload.status,
        cover_image: coverImage,
        canonical_url: payload.canonicalUrl || '',
        published_at: publishedAt,
      })
      .select('id')
      .single()

    if (insertError) {
      if (insertError.code === '23505') {
        throw new AppError(409, 'A post with this slug or translationKey already exists')
      }
      throw new AppError(500, 'Failed to create post', insertError.message)
    }

    await upsertTranslations(supabase, inserted.id, payload.translations)
    return getAdminPostById(inserted.id)
  }

  async function updateAdminPost(id, payload) {
    const supabase = getClient()
    const existing = await getAdminPostById(id)
    const coverImage =
      payload.coverImage?.trim() ||
      existing.coverImage ||
      getRandomUnsplashCover({ source: payload.source })

    const { error: updateError } = await supabase
      .from('posts')
      .update({
        slug: payload.slug,
        translation_key: payload.translationKey || existing.translationKey,
        source: payload.source,
        category: payload.category,
        tags: payload.tags,
        series_id: payload.seriesId ?? '',
        status: payload.status,
        cover_image: coverImage,
        canonical_url: payload.canonicalUrl ?? '',
        published_at: payload.publishedAt || existing.publishedAt,
      })
      .eq('id', id)

    if (updateError) {
      if (updateError.code === '23505') {
        throw new AppError(409, 'Another post already uses this slug or translationKey')
      }
      throw new AppError(500, 'Failed to update post', updateError.message)
    }

    await upsertTranslations(supabase, id, payload.translations)
    return getAdminPostById(id)
  }

  async function deleteAdminPost(id) {
    const supabase = getClient()
    const { data, error } = await supabase
      .from('posts')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle()

    if (error) {
      throw new AppError(500, 'Failed to delete post', error.message)
    }
    if (!data) {
      throw new AppError(404, 'Post not found')
    }

    return { deleted: true, id }
  }

  async function getDashboardStats() {
    const supabase = getClient()
    const [postsRes, commentsRes, messagesRes] = await Promise.all([
      supabase.from('posts').select('status, view_count, like_count'),
      supabase.from('comments').select('status'),
      supabase.from('contact_messages').select('status'),
    ])

    if (postsRes.error) throw new AppError(500, 'Failed to load post stats', postsRes.error.message)

    const posts = postsRes.data || []
    const comments = commentsRes.data || []
    const messages = messagesRes.data || []

    return {
      totalPosts: posts.length,
      publishedPosts: posts.filter((p) => p.status === 'published').length,
      draftPosts: posts.filter((p) => p.status === 'draft').length,
      archivedPosts: posts.filter((p) => p.status === 'archived').length,
      totalViews: posts.reduce((sum, p) => sum + Number(p.view_count || 0), 0),
      totalLikes: posts.reduce((sum, p) => sum + Number(p.like_count || 0), 0),
      totalComments: comments.length,
      visibleComments: comments.filter((c) => c.status === 'visible').length,
      unreadMessages: messages.filter((m) => m.status === 'new').length,
      totalMessages: messages.length,
    }
  }

  return {
    listPublishedPosts,
    getPublishedPostBySlug,
    getPopularTags,
    listAdminPosts,
    getAdminPostById,
    createAdminPost,
    updateAdminPost,
    deleteAdminPost,
    getDashboardStats,
  }
}

async function upsertTranslations(supabase, postId, translations) {
  const rows = []

  for (const locale of ['en', 'vi']) {
    const entry = translations?.[locale]
    if (!entry || !entry.title?.trim()) {
      continue
    }

    const content = entry.content ?? ''
    rows.push({
      post_id: postId,
      locale,
      title: entry.title.trim(),
      summary: (entry.summary ?? '').trim(),
      content,
      reading_time_minutes: estimateReadingTime(content),
    })
  }

  if (rows.length === 0) {
    return
  }

  const { error } = await supabase
    .from('post_translations')
    .upsert(rows, { onConflict: 'post_id,locale' })

  if (error) {
    throw new AppError(500, 'Failed to save post translations', error.message)
  }
}

async function checkHasLiked(supabase, postId, { userId, visitorId }) {
  if (userId) {
    const { data } = await supabase
      .from('post_reactions')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', userId)
      .eq('reaction_type', 'like')
      .maybeSingle()
    return Boolean(data)
  }

  if (visitorId) {
    const { data } = await supabase
      .from('post_reactions')
      .select('id')
      .eq('post_id', postId)
      .eq('visitor_id', visitorId)
      .eq('reaction_type', 'like')
      .maybeSingle()
    return Boolean(data)
  }

  return false
}

async function checkHasBookmarked(supabase, postId, userId) {
  if (!userId) return false
  const { data } = await supabase
    .from('post_bookmarks')
    .select('id')
    .eq('post_id', postId)
    .eq('user_id', userId)
    .maybeSingle()
  return Boolean(data)
}
