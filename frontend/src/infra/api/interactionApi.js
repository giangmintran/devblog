import { apiRequest } from './httpClient'
import { invalidatePostCache } from '../content-api/apiPostRepository'

export async function incrementPostView(slug) {
  const result = await apiRequest(`/posts/${encodeURIComponent(slug)}/view`, {
    method: 'POST',
  })
  invalidatePostCache({ slug })
  return result
}

export async function togglePostLike(slug) {
  const result = await apiRequest(`/posts/${encodeURIComponent(slug)}/like`, {
    method: 'POST',
  })
  invalidatePostCache({ slug })
  return result
}

export async function togglePostBookmark(slug) {
  const result = await apiRequest(`/posts/${encodeURIComponent(slug)}/bookmark`, {
    method: 'POST',
  })
  invalidatePostCache({ slug })
  return result
}

export async function fetchBookmarkedPosts(locale = 'en') {
  const params = new URLSearchParams({ locale })
  const data = await apiRequest(`/bookmarks?${params.toString()}`)
  return data.posts ?? []
}

export async function fetchPostComments(slug) {
  const data = await apiRequest(`/posts/${encodeURIComponent(slug)}/comments`)
  return data.comments ?? []
}

export async function createPostComment(slug, payload) {
  const data = await apiRequest(`/posts/${encodeURIComponent(slug)}/comments`, {
    method: 'POST',
    body: payload,
  })
  invalidatePostCache({ slug })
  return data.comment
}

export async function deletePostComment(commentId) {
  const result = await apiRequest(`/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
  })
  invalidatePostCache()
  return result
}

export async function submitContactMessage(payload) {
  const data = await apiRequest('/contact', {
    method: 'POST',
    body: payload,
  })
  return data.message
}
