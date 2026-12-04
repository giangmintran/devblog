import { Router } from 'express'
import { asyncHandler } from '../middleware/errorHandler.js'
import { validateBody } from '../middleware/validate.js'
import { getRandomUnsplashCover } from '../services/unsplashService.js'
import {
  adminPostUpsertSchema,
  commentModerateSchema,
  contactUpdateSchema,
} from '../validators/schemas.js'

export function createAdminRouter({
  postService,
  interactionService,
  contactService,
  auth,
}) {
  const router = Router()

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    next()
  })
  router.use(auth.requireAuth, auth.requireAdmin)

  router.get('/unsplash/random', (req, res) => {
    const source = String(req.query.source || 'posts')
    const excludeUrl = String(req.query.exclude || '')
    const url = getRandomUnsplashCover({ source, excludeUrl })
    res.json({ url })
  })

  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      const stats = await postService.getDashboardStats()
      res.json({ stats })
    }),
  )

  router.get(
    '/posts',
    asyncHandler(async (_req, res) => {
      const posts = await postService.listAdminPosts()
      res.json({ posts })
    }),
  )

  router.get(
    '/posts/:id',
    asyncHandler(async (req, res) => {
      const post = await postService.getAdminPostById(req.params.id)
      res.json({ post })
    }),
  )

  router.post(
    '/posts',
    validateBody(adminPostUpsertSchema),
    asyncHandler(async (req, res) => {
      const post = await postService.createAdminPost(req.validatedBody, req.profile)
      res.status(201).json({ post })
    }),
  )

  router.put(
    '/posts/:id',
    validateBody(adminPostUpsertSchema),
    asyncHandler(async (req, res) => {
      const post = await postService.updateAdminPost(req.params.id, req.validatedBody)
      res.json({ post })
    }),
  )

  router.delete(
    '/posts/:id',
    asyncHandler(async (req, res) => {
      const result = await postService.deleteAdminPost(req.params.id)
      res.json(result)
    }),
  )

  router.get(
    '/comments',
    asyncHandler(async (_req, res) => {
      const comments = await interactionService.listAdminComments()
      res.json({ comments })
    }),
  )

  router.patch(
    '/comments/:id',
    validateBody(commentModerateSchema),
    asyncHandler(async (req, res) => {
      const comment = await interactionService.moderateComment(
        req.params.id,
        req.validatedBody.status,
      )
      res.json({ comment })
    }),
  )

  router.get(
    '/contact',
    asyncHandler(async (_req, res) => {
      const messages = await contactService.listMessages()
      res.json({ messages })
    }),
  )

  router.patch(
    '/contact/:id',
    validateBody(contactUpdateSchema),
    asyncHandler(async (req, res) => {
      const message = await contactService.updateMessageStatus(
        req.params.id,
        req.validatedBody.status,
      )
      res.json({ message })
    }),
  )

  return router
}
