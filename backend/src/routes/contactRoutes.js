import { Router } from 'express'
import { asyncHandler } from '../middleware/errorHandler.js'
import { publicWriteLimiter } from '../middleware/rateLimit.js'
import { validateBody } from '../middleware/validate.js'
import { contactCreateSchema } from '../validators/schemas.js'

export function createContactRouter({ contactService }) {
  const router = Router()

  router.post(
    '/',
    publicWriteLimiter,
    validateBody(contactCreateSchema),
    asyncHandler(async (req, res) => {
      const message = await contactService.createMessage(req.validatedBody)
      res.status(201).json({ message })
    }),
  )

  return router
}
