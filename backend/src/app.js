import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env.js'
import { createAuthMiddleware } from './middleware/auth.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { createPostService } from './services/postService.js'
import { createInteractionService } from './services/interactionService.js'
import { createContactService } from './services/contactService.js'
import { createHealthRouter } from './routes/healthRoutes.js'
import { createAuthRouter } from './routes/authRoutes.js'
import { createPostRouter } from './routes/postRoutes.js'
import { createContactRouter } from './routes/contactRoutes.js'
import { createAdminRouter } from './routes/adminRoutes.js'

export function createApp(deps = {}) {
  const app = express()
  app.set('trust proxy', 1)

  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  app.use(helmet())
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          return callback(null, true)
        }
        return callback(new Error(`CORS blocked origin: ${origin}`))
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'x-visitor-id'],
    }),
  )
  app.use(express.json({ limit: '2mb' }))

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'))
  }

  const postService = deps.postService || createPostService()
  const interactionService = deps.interactionService || createInteractionService()
  const contactService = deps.contactService || createContactService()
  const auth = deps.auth || createAuthMiddleware()

  app.use('/api/v1/health', createHealthRouter())
  app.use('/api/v1/auth', createAuthRouter({ auth }))
  app.use('/api/v1', createPostRouter({ postService, interactionService, auth }))
  app.use('/api/v1/contact', createContactRouter({ contactService }))
  app.use(
    '/api/v1/admin',
    createAdminRouter({
      postService,
      interactionService,
      contactService,
      auth,
    }),
  )

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
