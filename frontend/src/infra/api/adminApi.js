import { apiRequest } from './httpClient'
import { invalidatePostCache } from '../content-api/apiPostRepository'

export async function fetchAdminStats() {
  const data = await apiRequest('/admin/stats')
  return data.stats
}

export async function fetchAdminPosts() {
  const data = await apiRequest('/admin/posts')
  return data.posts ?? []
}

export async function fetchAdminPostById(id) {
  const data = await apiRequest(`/admin/posts/${encodeURIComponent(id)}`)
  return data.post
}

export async function createAdminPost(payload) {
  const data = await apiRequest('/admin/posts', {
    method: 'POST',
    body: payload,
  })
  invalidatePostCache()
  return data.post
}

export async function updateAdminPost(id, payload) {
  const data = await apiRequest(`/admin/posts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  })
  invalidatePostCache()
  return data.post
}

export async function deleteAdminPost(id) {
  const result = await apiRequest(`/admin/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
  invalidatePostCache()
  return result
}

export async function fetchRandomUnsplashCover({ source = 'posts', exclude = '' } = {}) {
  const params = new URLSearchParams()
  if (source) params.set('source', source)
  if (exclude) params.set('exclude', exclude)
  const data = await apiRequest(`/admin/unsplash/random?${params.toString()}`)
  return data.url
}

export async function fetchAdminComments() {
  const data = await apiRequest('/admin/comments')
  return data.comments ?? []
}

export async function moderateAdminComment(id, status) {
  const data = await apiRequest(`/admin/comments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { status },
  })
  invalidatePostCache()
  return data.comment
}

export async function fetchAdminContactMessages() {
  const data = await apiRequest('/admin/contact')
  return data.messages ?? []
}

export async function updateAdminContactStatus(id, status) {
  const data = await apiRequest(`/admin/contact/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { status },
  })
  return data.message
}
