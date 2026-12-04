import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Breadcrumb } from '../components/Breadcrumb'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { isVietnamese } from '../utils/locale'

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { language } = useLanguage()
  const vi = isVietnamese(language)
  const {
    user,
    profile,
    loading: authLoading,
    isAuthEnabled,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
  } = useAuth()

  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

  const oauthError = searchParams.get('error_description') || searchParams.get('error') || ''
  const displayedMessage = message.text
    ? message
    : oauthError
      ? { type: 'error', text: oauthError }
      : { type: '', text: '' }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setMessage({ type: '', text: '' })

    try {
      if (mode === 'signin') {
        await signIn(email, password)
        navigate('/dashboard')
      } else {
        await signUp(email, password, displayName)
        setMessage({
          type: 'success',
          text: vi
            ? 'Đăng ký thành công! Vui lòng kiểm tra email nếu Supabase yêu cầu xác nhận.'
            : 'Account created! Please check your email if confirmation is enabled.',
        })
      }
    } catch (error) {
      setMessage({ type: 'error', text: error.message })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogleSignIn() {
    setSubmitting(true)
    setMessage({ type: '', text: '' })
    try {
      await signInWithGoogle()
    } catch (error) {
      setMessage({ type: 'error', text: error.message })
      setSubmitting(false)
    }
  }

  const avatarUrl =
    profile?.avatarUrl || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || ''
  const accountName =
    profile?.displayName || user?.user_metadata?.full_name || user?.user_metadata?.name || ''

  return (
    <section className="auth-page inner-page">
      <Breadcrumb
        crumbs={[
          { label: vi ? 'Trang chủ' : 'Home', to: '/' },
          { label: vi ? 'Tài khoản' : 'Account' },
        ]}
      />

      {!isAuthEnabled ? (
        <article className="panel">
          <h1>{vi ? 'Chưa cấu hình Supabase Auth' : 'Supabase Auth Not Configured'}</h1>
          <p>
            {vi
              ? 'Hãy cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong frontend/.env.'
              : 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env to enable sign in.'}
          </p>
        </article>
      ) : authLoading ? (
        <article className="panel auth-card">
          <p className="muted-note">{vi ? 'Đang kiểm tra phiên đăng nhập...' : 'Checking session...'}</p>
        </article>
      ) : user ? (
        <article className="panel auth-card">
          <h1>{vi ? 'Tài khoản đang đăng nhập' : 'Signed In Account'}</h1>
          <div className="auth-profile-row">
            {avatarUrl ? (
              <img
                className="auth-avatar"
                src={avatarUrl}
                alt={accountName || user.email}
                referrerPolicy="no-referrer"
              />
            ) : null}
            <div>
              {accountName ? (
                <p>
                  <strong>{accountName}</strong>
                </p>
              ) : null}
              <p>
                <strong>Email:</strong> {user.email}
              </p>
              <p>
                <strong>{vi ? 'Vai trò' : 'Role'}:</strong> {profile?.role || 'reader'}
              </p>
            </div>
          </div>
          <div className="hero-actions">
            {profile?.role === 'admin' || profile?.role === 'editor' ? (
              <button type="button" className="button-primary" onClick={() => navigate('/dashboard')}>
                Dashboard
              </button>
            ) : null}
            <button type="button" className="button-secondary" onClick={() => navigate('/bookmarks')}>
              {vi ? 'Bài đã lưu' : 'Bookmarks'}
            </button>
            <button type="button" className="button-secondary" onClick={() => signOut()}>
              {vi ? 'Đăng xuất' : 'Sign out'}
            </button>
          </div>
        </article>
      ) : (
        <article className="panel auth-card">
          <div className="auth-tabs">
            <button
              type="button"
              className={mode === 'signin' ? 'is-active' : ''}
              onClick={() => {
                setMode('signin')
                setMessage({ type: '', text: '' })
              }}
            >
              {vi ? 'Đăng nhập' : 'Sign in'}
            </button>
            <button
              type="button"
              className={mode === 'signup' ? 'is-active' : ''}
              onClick={() => {
                setMode('signup')
                setMessage({ type: '', text: '' })
              }}
            >
              {vi ? 'Đăng ký' : 'Sign up'}
            </button>
          </div>

          <h1>
            {mode === 'signin'
              ? vi
                ? 'Đăng nhập DevBlog'
                : 'Sign in to DevBlog'
              : vi
                ? 'Tạo tài khoản'
                : 'Create Account'}
          </h1>

          <button
            type="button"
            className="oauth-btn"
            onClick={handleGoogleSignIn}
            disabled={submitting}
          >
            <GoogleIcon />
            <span>{vi ? 'Tiếp tục với Google' : 'Continue with Google'}</span>
          </button>

          <div className="auth-divider" role="separator">
            <span>{vi ? 'hoặc dùng email' : 'or with email'}</span>
          </div>

          <form className="stack-form" onSubmit={handleSubmit}>
            {mode === 'signup' ? (
              <label className="form-field">
                <span>{vi ? 'Tên hiển thị' : 'Display name'}</span>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Minh Giang"
                />
              </label>
            ) : null}

            <label className="form-field">
              <span>Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label className="form-field">
              <span>{vi ? 'Mật khẩu' : 'Password'}</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
              />
            </label>

            {displayedMessage.text ? (
              <p className={displayedMessage.type === 'error' ? 'form-error' : 'form-success'}>
                {displayedMessage.text}
              </p>
            ) : null}

            <button className="button-primary" type="submit" disabled={submitting}>
              {submitting
                ? vi
                  ? 'Đang xử lý...'
                  : 'Submitting...'
                : mode === 'signin'
                  ? vi
                    ? 'Đăng nhập'
                    : 'Sign in'
                  : vi
                    ? 'Đăng ký'
                    : 'Create account'}
            </button>
          </form>
        </article>
      )}
    </section>
  )
}
