import { PostRepository } from '../../domain/posts/postRepository'
import { apiRequest } from '../api/httpClient'

const LIST_TTL_MS = 2 * 60 * 1000
const DETAIL_TTL_MS = 45 * 1000

const listCache = new Map()
const detailCache = new Map()
const inFlightRequests = new Map()

function buildListCacheKey(options = {}) {
  return JSON.stringify({
    locale: options.locale || '',
    source: options.source || '',
    tag: options.tag || '',
    category: options.category || '',
    search: options.search || '',
  })
}

function buildDetailCacheKey(slug, options = {}) {
  return `${slug}::${options.locale || ''}`
}

function readFreshCache(cache, key) {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    cache.delete(key)
    return null
  }
  return entry.value
}

function writeCache(cache, key, value, ttlMs) {
  cache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  })
}

async function deduplicateRequest(flightKey, fetcher) {
  const existing = inFlightRequests.get(flightKey)
  if (existing) {
    return existing
  }

  const promise = fetcher().finally(() => {
    inFlightRequests.delete(flightKey)
  })
  inFlightRequests.set(flightKey, promise)
  return promise
}

export function invalidatePostCache({ slug } = {}) {
  if (!slug) {
    listCache.clear()
    detailCache.clear()
    return
  }

  const prefix = `${slug}::`
  for (const key of detailCache.keys()) {
    if (key.startsWith(prefix)) {
      detailCache.delete(key)
    }
  }
  listCache.clear()
}

export class ApiPostRepository extends PostRepository {
  async getAllPosts(options = {}) {
    const cacheKey = buildListCacheKey(options)
    const cached = readFreshCache(listCache, cacheKey)
    if (cached !== null) {
      return cached
    }

    return deduplicateRequest(`list:${cacheKey}`, async () => {
      const params = new URLSearchParams()
      if (options.locale) params.set('locale', options.locale)
      if (options.source) params.set('source', options.source)
      if (options.tag) params.set('tag', options.tag)
      if (options.category) params.set('category', options.category)
      if (options.search) params.set('search', options.search)

      const query = params.toString()
      const data = await apiRequest(`/posts${query ? `?${query}` : ''}`)
      const posts = data.posts ?? []
      writeCache(listCache, cacheKey, posts, LIST_TTL_MS)
      return posts
    })
  }

  async getPostBySlug(slug, options = {}) {
    const cacheKey = buildDetailCacheKey(slug, options)
    const cached = readFreshCache(detailCache, cacheKey)
    if (cached !== null) {
      return cached
    }

    return deduplicateRequest(`detail:${cacheKey}`, async () => {
      const params = new URLSearchParams()
      if (options.locale) params.set('locale', options.locale)
      const query = params.toString()

      try {
        const data = await apiRequest(`/posts/${encodeURIComponent(slug)}${query ? `?${query}` : ''}`)
        const post = data.post ?? null
        if (post) {
          writeCache(detailCache, cacheKey, post, DETAIL_TTL_MS)
        }
        return post
      } catch (error) {
        if (error.status === 404) {
          return null
        }
        throw error
      }
    })
  }
}

export const apiPostRepository = new ApiPostRepository()
