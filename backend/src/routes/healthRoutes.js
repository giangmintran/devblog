import { Router } from 'express'
import { env } from '../config/env.js'

export function createHealthRouter() {
  const router = Router()

  router.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'devblog-backend',
      supabaseConfigured: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
      timestamp: new Date().toISOString(),
    })
  })

  return router
}
