import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../../infra/supabase/supabaseClient'
import { apiRequest } from '../../infra/api/httpClient'
import { invalidatePostCache } from '../../infra/content-api/apiPostRepository'
import { isApiProvider } from '../../infra/postRepositoryFactory'

const AuthContext = createContext({
  user: null,
  profile: null,
  isAdmin: false,
  loading: false,
  isAuthEnabled: false,
  signIn: async () => {},
  signUp: async () => {},
  signInWithGoogle: async () => {},
  signOut: async () => {},
})

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const syncProfile = useCallback(async (sessionUser) => {
    if (!sessionUser) {
      setProfile(null)
      return
    }

    if (isApiProvider) {
      try {
        const data = await apiRequest('/auth/me')
        setProfile(data.profile ?? null)
        return
      } catch {
        // Fallback to basic user metadata if backend is temporarily unreachable
      }
    }

    const meta = sessionUser.user_metadata || {}
    setProfile({
      id: sessionUser.id,
      email: sessionUser.email,
      displayName: meta.display_name || meta.full_name || meta.name || sessionUser.email || '',
      avatarUrl: meta.avatar_url || meta.picture || '',
      role: 'reader',
    })
  }, [])

  useEffect(() => {
    if (!supabase) {
      return
    }

    let active = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      const sessionUser = data?.session?.user ?? null
      setUser(sessionUser)
      await syncProfile(sessionUser)
      if (active) setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user ?? null
      invalidatePostCache()
      setUser(sessionUser)
      syncProfile(sessionUser)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [syncProfile])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured in frontend/.env')
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  }, [])

  const signUp = useCallback(async (email, password, displayName) => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured in frontend/.env')
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName || email.split('@')[0] },
      },
    })
    if (error) throw error
    return data
  }, [])

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured in frontend/.env')
    }
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/login`,
      },
    })
    if (error) throw error
    return data
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    invalidatePostCache()
    setUser(null)
    setProfile(null)
  }, [])

  const isAdmin = profile?.role === 'admin' || profile?.role === 'editor'

  const value = useMemo(
    () => ({
      user,
      profile,
      isAdmin,
      loading,
      isAuthEnabled: isSupabaseConfigured,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
    }),
    [user, profile, isAdmin, loading, signIn, signUp, signInWithGoogle, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
