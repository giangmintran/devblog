import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { createAuthMiddleware } from '../src/middleware/auth.js'

function createMockDeps() {
  const samplePost = {
    id: 'post-1',
    slug: 'sample-post',
    translationKey: 'posts:sample-post',
    locale: 'en',
    title: 'Sample Post',
    summary: 'Summary',
    tags: ['nodejs'],
    category: 'backend',
    authorId: 'admin',
    seriesId: '',
    status: 'published',
    publishedAt: '2026-04-16',
    updatedAt: '2026-04-16',
    coverImage: '',
    canonicalUrl: '',
    source: 'posts',
    content: '# Sample Post',
    readingTimeMinutes: 1,
    viewCount: 10,
    likeCount: 2,
  }

  const auth = createAuthMiddleware({
    async authResolver(token) {
      if (token === 'admin-token') {
        return {
          user: { id: 'admin-1', email: 'admin@devblog.local' },
          profile: { id: 'admin-1', display_name: 'Admin', role: 'admin' },
        }
      }
      if (token === 'reader-token') {
        return {
          user: { id: 'user-1', email: 'reader@devblog.local' },
          profile: { id: 'user-1', display_name: 'Reader', role: 'reader' },
        }
      }
      return null
    },
  })

  const postService = {
    async listPublishedPosts() {
      return [samplePost]
    },
    async getPublishedPostBySlug(slug) {
      return slug === 'sample-post' ? { ...samplePost, commentCount: 0, hasLiked: false, hasBookmarked: false } : null
    },
    async getPopularTags() {
      return [{ tag: 'nodejs', count: 1 }]
    },
    async listAdminPosts() {
      return [samplePost]
    },
    async createAdminPost(payload) {
      return { id: 'post-2', ...payload }
    },
    async getDashboardStats() {
      return { totalPosts: 1, publishedPosts: 1, totalViews: 10 }
    },
  }

  const interactionService = {
    async incrementView(slug) {
      return { slug, viewCount: 11 }
    },
    async toggleLike(slug) {
      return { slug, liked: true, likeCount: 3 }
    },
    async listPostComments() {
      return []
    },
    async createComment(slug, payload, { profile }) {
      return {
        id: 'c-1',
        postId: 'post-1',
        authorName: profile?.display_name || payload.authorName,
        body: payload.body,
        status: 'visible',
      }
    },
  }

  const contactService = {
    async createMessage(payload) {
      return { id: 'msg-1', ...payload, status: 'new' }
    },
    async listMessages() {
      return []
    },
  }

  return { auth, postService, interactionService, contactService }
}

async function withServer(deps, fn) {
  const app = createApp(deps)
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    await fn(baseUrl)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('GET /api/v1/health returns ok status', async () => {
  await withServer(createMockDeps(), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/health`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.status, 'ok')
    assert.equal(body.service, 'devblog-backend')
  })
})

test('GET /api/v1/posts and /api/v1/posts/:slug return posts and 404 when missing', async () => {
  await withServer(createMockDeps(), async (baseUrl) => {
    const listRes = await fetch(`${baseUrl}/api/v1/posts?locale=en`)
    assert.equal(listRes.status, 200)
    assert.match(listRes.headers.get('cache-control') || '', /public, max-age=60, s-maxage=300/)
    const listBody = await listRes.json()
    assert.equal(listBody.posts.length, 1)
    assert.equal(listBody.posts[0].slug, 'sample-post')

    const detailRes = await fetch(`${baseUrl}/api/v1/posts/sample-post?locale=en`)
    assert.equal(detailRes.status, 200)
    assert.equal(detailRes.headers.get('cache-control'), 'private, no-cache')
    assert.match(detailRes.headers.get('vary') || '', /Authorization/i)

    const notFoundRes = await fetch(`${baseUrl}/api/v1/posts/non-existent`)
    assert.equal(notFoundRes.status, 404)
  })
})

test('Admin routes enforce 401 unauthenticated and 403 for reader role, allow admin', async () => {
  await withServer(createMockDeps(), async (baseUrl) => {
    const unauthRes = await fetch(`${baseUrl}/api/v1/admin/stats`)
    assert.equal(unauthRes.status, 401)

    const readerRes = await fetch(`${baseUrl}/api/v1/admin/stats`, {
      headers: { Authorization: 'Bearer reader-token' },
    })
    assert.equal(readerRes.status, 403)

    const adminRes = await fetch(`${baseUrl}/api/v1/admin/stats`, {
      headers: { Authorization: 'Bearer admin-token' },
    })
    assert.equal(adminRes.status, 200)
    assert.equal(adminRes.headers.get('cache-control'), 'private, no-store')
    const statsBody = await adminRes.json()
    assert.equal(statsBody.stats.totalPosts, 1)

    const createRes = await fetch(`${baseUrl}/api/v1/admin/posts`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        slug: 'new-article',
        source: 'posts',
        category: 'backend',
        tags: ['nodejs'],
        status: 'published',
        translations: {
          en: { title: 'New Article', summary: 'Summary', content: '# Hi' },
        },
      }),
    })
    assert.equal(createRes.status, 201)
    const createdBody = await createRes.json()
    assert.equal(createdBody.post.slug, 'new-article')

    const randomCoverRes = await fetch(`${baseUrl}/api/v1/admin/unsplash/random?source=dev-life`, {
      headers: { Authorization: 'Bearer admin-token' },
    })
    assert.equal(randomCoverRes.status, 200)
    const coverBody = await randomCoverRes.json()
    assert.match(coverBody.url, /^https:\/\/images\.unsplash\.com\/photo-/)
  })
})

test('Reader interactions: view, like, comment, contact work cleanly', async () => {
  await withServer(createMockDeps(), async (baseUrl) => {
    const viewRes = await fetch(`${baseUrl}/api/v1/posts/sample-post/view`, { method: 'POST' })
    assert.equal(viewRes.status, 200)
    assert.equal((await viewRes.json()).viewCount, 11)

    const commentRes = await fetch(`${baseUrl}/api/v1/posts/sample-post/comments`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer reader-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ body: 'Very helpful post!' }),
    })
    assert.equal(commentRes.status, 201)
    assert.equal((await commentRes.json()).comment.authorName, 'Reader')

    const contactRes = await fetch(`${baseUrl}/api/v1/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alex',
        email: 'alex@example.com',
        subject: 'Question',
        message: 'Could you cover Redis next?',
      }),
    })
    assert.equal(contactRes.status, 201)
    assert.equal((await contactRes.json()).message.status, 'new')
  })
})
