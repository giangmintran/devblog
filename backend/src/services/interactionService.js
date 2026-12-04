import { getSupabaseAdmin } from '../config/supabase.js'
import { AppError } from '../middleware/errorHandler.js'
import { mapDbPostToDto, normalizeLocale } from './postMapper.js'

export function createInteractionService({ getClient = getSupabaseAdmin } = {}) {
  async function findPublishedPostIdBySlug(supabase, slug) {
    const { data, error } = await supabase
      .from('posts')
      .select('id, like_count, view_count')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle()

    if (error) {
      throw new AppError(500, 'Failed to look up post', error.message)
    }
    if (!data) {
      throw new AppError(404, 'Post not found')
    }
    return data
  }

  async function incrementView(slug) {
    const supabase = getClient()
    const { data, error } = await supabase.rpc('increment_post_view', {
      target_slug: slug,
    })

    if (error) {
      throw new AppError(500, 'Failed to increment view count', error.message)
    }

    return { slug, viewCount: Number(data ?? 0) }
  }

  async function toggleLike(slug, { userId = null, visitorId = '' } = {}) {
    if (!userId && !visitorId) {
      throw new AppError(400, 'Missing visitor identifier or user session')
    }

    const supabase = getClient()
    const post = await findPublishedPostIdBySlug(supabase, slug)

    let existingQuery = supabase
      .from('post_reactions')
      .select('id')
      .eq('post_id', post.id)
      .eq('reaction_type', 'like')

    existingQuery = userId
      ? existingQuery.eq('user_id', userId)
      : existingQuery.eq('visitor_id', visitorId)

    const { data: existing, error: lookupError } = await existingQuery.maybeSingle()
    if (lookupError) {
      throw new AppError(500, 'Failed to query reaction state', lookupError.message)
    }

    let liked = false
    if (existing) {
      const { error: deleteError } = await supabase
        .from('post_reactions')
        .delete()
        .eq('id', existing.id)
      if (deleteError) {
        throw new AppError(500, 'Failed to remove like', deleteError.message)
      }
      liked = false
    } else {
      const { error: insertError } = await supabase.from('post_reactions').insert({
        post_id: post.id,
        user_id: userId || null,
        visitor_id: userId ? null : visitorId,
        reaction_type: 'like',
      })
      if (insertError) {
        throw new AppError(500, 'Failed to add like', insertError.message)
      }
      liked = true
    }

    const { data: updatedPost } = await supabase
      .from('posts')
      .select('like_count')
      .eq('id', post.id)
      .single()

    return {
      slug,
      liked,
      likeCount: Number(updatedPost?.like_count ?? 0),
    }
  }

  async function toggleBookmark(slug, userId) {
    const supabase = getClient()
    const post = await findPublishedPostIdBySlug(supabase, slug)

    const { data: existing, error: lookupError } = await supabase
      .from('post_bookmarks')
      .select('id')
      .eq('post_id', post.id)
      .eq('user_id', userId)
      .maybeSingle()

    if (lookupError) {
      throw new AppError(500, 'Failed to query bookmark', lookupError.message)
    }

    let bookmarked = false
    if (existing) {
      const { error: deleteError } = await supabase
        .from('post_bookmarks')
        .delete()
        .eq('id', existing.id)
      if (deleteError) {
        throw new AppError(500, 'Failed to remove bookmark', deleteError.message)
      }
      bookmarked = false
    } else {
      const { error: insertError } = await supabase.from('post_bookmarks').insert({
        post_id: post.id,
        user_id: userId,
      })
      if (insertError) {
        throw new AppError(500, 'Failed to save bookmark', insertError.message)
      }
      bookmarked = true
    }

    return { slug, bookmarked }
  }

  async function listBookmarks(userId, locale = 'en') {
    const supabase = getClient()
    const preferredLocale = normalizeLocale(locale)

    const { data, error } = await supabase
      .from('post_bookmarks')
      .select(`
        created_at,
        posts (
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
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      throw new AppError(500, 'Failed to fetch bookmarks', error.message)
    }

    return (data || [])
      .map((entry) => entry.posts)
      .filter((post) => post && post.status === 'published')
      .map((post) => mapDbPostToDto(post, preferredLocale, { hasBookmarked: true }))
  }

  async function listPostComments(slug) {
    const supabase = getClient()
    const post = await findPublishedPostIdBySlug(supabase, slug)

    const { data, error } = await supabase
      .from('comments')
      .select('id, post_id, user_id, author_name, parent_id, body, status, created_at, updated_at')
      .eq('post_id', post.id)
      .eq('status', 'visible')
      .order('created_at', { ascending: true })

    if (error) {
      throw new AppError(500, 'Failed to load comments', error.message)
    }

    return (data || []).map(mapCommentRow)
  }

  async function createComment(slug, payload, { user = null, profile = null } = {}) {
    const supabase = getClient()
    const post = await findPublishedPostIdBySlug(supabase, slug)

    const resolvedAuthorName =
      profile?.display_name?.trim() ||
      user?.email?.split('@')[0] ||
      payload.authorName?.trim() ||
      ''

    if (!resolvedAuthorName) {
      throw new AppError(400, 'Author name is required for guest comments')
    }

    if (payload.parentId) {
      const { data: parent } = await supabase
        .from('comments')
        .select('id, post_id')
        .eq('id', payload.parentId)
        .maybeSingle()

      if (!parent || parent.post_id !== post.id) {
        throw new AppError(400, 'Invalid parent comment')
      }
    }

    const { data, error } = await supabase
      .from('comments')
      .insert({
        post_id: post.id,
        user_id: user?.id || null,
        author_name: resolvedAuthorName,
        parent_id: payload.parentId || null,
        body: payload.body,
        status: 'visible',
      })
      .select('id, post_id, user_id, author_name, parent_id, body, status, created_at, updated_at')
      .single()

    if (error) {
      throw new AppError(500, 'Failed to create comment', error.message)
    }

    return mapCommentRow(data)
  }

  async function deleteComment(commentId, { user, profile }) {
    const supabase = getClient()
    const { data: existing, error: fetchError } = await supabase
      .from('comments')
      .select('id, user_id')
      .eq('id', commentId)
      .maybeSingle()

    if (fetchError) {
      throw new AppError(500, 'Failed to look up comment', fetchError.message)
    }
    if (!existing) {
      throw new AppError(404, 'Comment not found')
    }

    const isAdmin = profile?.role === 'admin' || profile?.role === 'editor'
    const isOwner = existing.user_id && existing.user_id === user?.id
    if (!isAdmin && !isOwner) {
      throw new AppError(403, 'You do not have permission to delete this comment')
    }

    const { error: deleteError } = await supabase.from('comments').delete().eq('id', commentId)
    if (deleteError) {
      throw new AppError(500, 'Failed to delete comment', deleteError.message)
    }

    return { deleted: true, id: commentId }
  }

  async function listAdminComments() {
    const supabase = getClient()
    const { data, error } = await supabase
      .from('comments')
      .select(`
        id, post_id, user_id, author_name, parent_id, body, status, created_at, updated_at,
        posts ( slug, source )
      `)
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      throw new AppError(500, 'Failed to load comments for moderation', error.message)
    }

    return (data || []).map((row) => ({
      ...mapCommentRow(row),
      postSlug: row.posts?.slug || '',
      postSource: row.posts?.source || 'posts',
    }))
  }

  async function moderateComment(commentId, status) {
    const supabase = getClient()
    const { data, error } = await supabase
      .from('comments')
      .update({ status })
      .eq('id', commentId)
      .select('id, post_id, user_id, author_name, parent_id, body, status, created_at, updated_at')
      .maybeSingle()

    if (error) {
      throw new AppError(500, 'Failed to moderate comment', error.message)
    }
    if (!data) {
      throw new AppError(404, 'Comment not found')
    }

    return mapCommentRow(data)
  }

  return {
    incrementView,
    toggleLike,
    toggleBookmark,
    listBookmarks,
    listPostComments,
    createComment,
    deleteComment,
    listAdminComments,
    moderateComment,
  }
}

function mapCommentRow(row) {
  return {
    id: row.id,
    postId: row.post_id,
    userId: row.user_id,
    authorName: row.author_name,
    parentId: row.parent_id,
    body: row.body,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
