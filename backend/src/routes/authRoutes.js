import { Router } from 'express'

export function createAuthRouter({ auth }) {
  const router = Router()

  router.get('/me', auth.requireAuth, (req, res) => {
    res.set('Cache-Control', 'private, no-store')
    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
      },
      profile: {
        id: req.profile.id,
        email: req.profile.email,
        displayName: req.profile.display_name,
        avatarUrl: req.profile.avatar_url,
        role: req.profile.role,
      },
    })
  })

  return router
}
