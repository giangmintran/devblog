import { getSupabaseAdmin, getSupabaseAuth } from '../config/supabase.js'
import { AppError } from './errorHandler.js'

function extractBearerToken(req) {
  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) {
    return ''
  }
  return header.slice('Bearer '.length).trim()
}

export function createAuthMiddleware({ authResolver } = {}) {
  async function resolveUser(token) {
    if (authResolver) {
      return authResolver(token)
    }

    const supabaseAuth = getSupabaseAuth()
    const { data: userData, error: userError } = await supabaseAuth.auth.getUser(token)
    if (userError || !userData?.user) {
      return null
    }

    const supabaseAdmin = getSupabaseAdmin()
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, email, display_name, avatar_url, role')
      .eq('id', userData.user.id)
      .maybeSingle()

    const meta = userData.user.user_metadata || {}
    return {
      user: userData.user,
      profile: profile || {
        id: userData.user.id,
        email: userData.user.email,
        display_name:
          meta.display_name || meta.full_name || meta.name || userData.user.email || '',
        avatar_url: meta.avatar_url || meta.picture || '',
        role: 'reader',
      },
    }
  }

  async function optionalAuth(req, _res, next) {
    try {
      const token = extractBearerToken(req)
      if (!token) {
        return next()
      }

      const resolved = await resolveUser(token)
      if (resolved) {
        req.user = resolved.user
        req.profile = resolved.profile
      }
      return next()
    } catch {
      return next()
    }
  }

  async function requireAuth(req, _res, next) {
    try {
      const token = extractBearerToken(req)
      if (!token) {
        return next(new AppError(401, 'Authentication required'))
      }

      const resolved = await resolveUser(token)
      if (!resolved) {
        return next(new AppError(401, 'Invalid or expired authentication token'))
      }

      req.user = resolved.user
      req.profile = resolved.profile
      return next()
    } catch (error) {
      return next(error)
    }
  }

  function requireAdmin(req, _res, next) {
    const role = req.profile?.role
    if (role !== 'admin' && role !== 'editor') {
      return next(new AppError(403, 'Admin or editor privileges required'))
    }
    return next()
  }

  return {
    optionalAuth,
    requireAuth,
    requireAdmin,
  }
}
