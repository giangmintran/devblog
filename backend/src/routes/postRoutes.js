import { Router } from 'express'
import { asyncHandler, AppError } from '../middleware/errorHandler.js'
import { validateBody, validateQuery } from '../middleware/validate.js'
import { publicWriteLimiter, viewLimiter } from '../middleware/rateLimit.js'
import { commentCreateSchema, postListQuerySchema } from '../validators/schemas.js'

const PUBLIC_FEED_CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600'
const PUBLIC_COMMENTS_CACHE = 'public, max-age=30, s-maxage=60, stale-while-revalidate=120'

function getVisitorId(req) {
  return String(req.headers['x-visitor-id'] || '').trim().slice(0, 128)
}

export function createPostRouter({ postService, interactionService, auth }) {
  const router = Router()

  router.get(
    '/posts',
    validateQuery(postListQuerySchema),
    asyncHandler(async (req, res) => {
      const posts = await postService.listPublishedPosts(req.validatedQuery)
      res.set('Cache-Control', PUBLIC_FEED_CACHE)
      res.json({ posts })
    }),
  )

  router.get(
    '/tags',
    asyncHandler(async (req, res) => {
      const locale = req.query.locale === 'vi' ? 'vi' : 'en'
      const tags = await postService.getPopularTags({ locale })
      res.set('Cache-Control', PUBLIC_FEED_CACHE)
      res.json({ tags })
    }),
  )

  router.get(
    '/bookmarks',
    auth.requireAuth,
    asyncHandler(async (req, res) => {
      const locale = req.query.locale === 'vi' ? 'vi' : 'en'
      const posts = await interactionService.listBookmarks(req.user.id, locale)
      res.set('Cache-Control', 'private, no-store')
      res.json({ posts })
    }),
  )

  router.get(
    '/posts/:slug',
    auth.optionalAuth,
    asyncHandler(async (req, res) => {
      const locale = req.query.locale === 'vi' ? 'vi' : 'en'
      const post = await postService.getPublishedPostBySlug(req.params.slug, {
        locale,
        userId: req.user?.id || null,
        visitorId: getVisitorId(req),
      })

      if (!post) {
        throw new AppError(404, 'Post not found')
      }

      res.set('Cache-Control', 'private, no-cache')
      res.set('Vary', 'Authorization, x-visitor-id')
      res.json({ post })
    }),
  )

  router.post(
    '/posts/:slug/view',
    viewLimiter,
    asyncHandler(async (req, res) => {
      const result = await interactionService.incrementView(req.params.slug)
      res.json(result)
    }),
  )

  router.post(
    '/posts/:slug/like',
    publicWriteLimiter,
    auth.optionalAuth,
    asyncHandler(async (req, res) => {
      const result = await interactionService.toggleLike(req.params.slug, {
        userId: req.user?.id || null,
        visitorId: getVisitorId(req),
      })
      res.json(result)
    }),
  )

  router.post(
    '/posts/:slug/bookmark',
    auth.requireAuth,
    asyncHandler(async (req, res) => {
      const result = await interactionService.toggleBookmark(req.params.slug, req.user.id)
      res.json(result)
    }),
  )

  router.get(
    '/posts/:slug/comments',
    asyncHandler(async (req, res) => {
      const comments = await interactionService.listPostComments(req.params.slug)
      res.set('Cache-Control', PUBLIC_COMMENTS_CACHE)
      res.json({ comments })
    }),
  )

  router.post(
    '/posts/:slug/comments',
    publicWriteLimiter,
    auth.optionalAuth,
    validateBody(commentCreateSchema),
    asyncHandler(async (req, res) => {
      const comment = await interactionService.createComment(
        req.params.slug,
        req.validatedBody,
        { user: req.user, profile: req.profile },
      )
      res.status(201).json({ comment })
    }),
  )

  router.delete(
    '/comments/:id',
    auth.requireAuth,
    asyncHandler(async (req, res) => {
      const result = await interactionService.deleteComment(req.params.id, {
        user: req.user,
        profile: req.profile,
      })
      res.json(result)
    }),
  )

  return router
}
