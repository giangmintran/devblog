import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLanguage } from '../context/LanguageContext'
import { useAuth } from '../context/AuthContext'
import { isApiProvider } from '../../infra/postRepositoryFactory'
import { isVietnamese } from '../utils/locale'

export function SiteLayout() {
  const [theme, setTheme] = useState('light')
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchDraft, setSearchDraft] = useState('')
  const searchInputRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const isSearchSyncedRoute = location.pathname === '/' || location.pathname === '/blog'
  const searchText = isSearchSyncedRoute ? (searchParams.get('q') || '') : searchDraft
  const { language, setLanguage, supportedLanguages } = useLanguage()
  const { user, isAdmin, isAuthEnabled, signOut } = useAuth()
  const vi = isVietnamese(language)

  const languageLabels = {
    en: 'EN',
    vi: 'VI',
  }

  useEffect(() => {
    const storedTheme = localStorage.getItem('devblog-theme')

    if (storedTheme === 'light' || storedTheme === 'dark') {
      setTheme(storedTheme)
      document.documentElement.setAttribute('data-theme', storedTheme)
      return
    }

    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const initialTheme = prefersDark ? 'dark' : 'light'
    setTheme(initialTheme)
    document.documentElement.setAttribute('data-theme', initialTheme)
  }, [])

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus()
    }
  }, [searchOpen])

  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    document.documentElement.setAttribute('data-theme', nextTheme)
    localStorage.setItem('devblog-theme', nextTheme)
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  function handleSearchChange(event) {
    const value = event.target.value

    if (isSearchSyncedRoute) {
      const next = new URLSearchParams(searchParams)
      if (value.trim()) {
        next.set('q', value)
      } else {
        next.delete('q')
      }
      setSearchParams(next, { replace: true })
      return
    }

    setSearchDraft(value)
  }

  function handleSearchSubmit(event) {
    event.preventDefault()
    const trimmed = searchText.trim()
    if (location.pathname !== '/' && location.pathname !== '/blog') {
      navigate(trimmed ? `/blog?q=${encodeURIComponent(trimmed)}` : '/blog')
      setSearchOpen(false)
      return
    }
    if (location.pathname === '/' && trimmed) {
      document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <div className="wrap">
      <header className="nav">
        <Link to="/" className="brand" onClick={closeMenu}>
          <i aria-hidden="true" />
          DevBlog
        </Link>

        <nav
          id="main-navigation"
          className={`navlinks${menuOpen ? ' open' : ''}`}
          aria-label="Main navigation"
        >
          <NavLink to="/" end onClick={closeMenu}>
            {vi ? 'Trang chủ' : 'Home'}
          </NavLink>
          <NavLink to="/blog" onClick={closeMenu}>
            {vi ? 'Bài viết' : 'Blog'}
          </NavLink>
          <NavLink to="/dev-life" onClick={closeMenu}>
            Dev's Life
          </NavLink>
          <NavLink to="/contact" onClick={closeMenu}>
            {vi ? 'Liên hệ' : 'Contact'}
          </NavLink>
          {isApiProvider && user ? (
            <NavLink to="/bookmarks" onClick={closeMenu}>
              {vi ? 'Đã lưu' : 'Bookmarks'}
            </NavLink>
          ) : null}
          {isApiProvider && isAdmin ? (
            <NavLink to="/dashboard" onClick={closeMenu}>
              Dashboard
            </NavLink>
          ) : null}
        </nav>

        <div className="navright">
          <button
            className={`iconbtn${searchOpen ? ' is-open' : ''}`}
            id="searchToggle"
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label={vi ? 'Tìm kiếm' : 'Search'}
            aria-expanded={searchOpen}
            aria-controls="searchBox"
            title={vi ? 'Tìm kiếm bài viết' : 'Search articles'}
          >
            ⌕
          </button>

          <button
            className="iconbtn"
            id="themeToggle"
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? '☾' : '☼'}
          </button>

          <div className="language-toggle" role="group" aria-label="Select content language">
            {supportedLanguages.map((code) => {
              const isActive = language === code

              return (
                <button
                  key={code}
                  type="button"
                  className={`language-toggle-btn${isActive ? ' is-active' : ''}`}
                  onClick={() => setLanguage(code)}
                  aria-pressed={isActive}
                >
                  {languageLabels[code] ?? code.toUpperCase()}
                </button>
              )
            })}
          </div>

          {isApiProvider && isAuthEnabled ? (
            user ? (
              <button className="nav-pill-btn" type="button" onClick={() => signOut()}>
                {vi ? 'Đăng xuất' : 'Sign out'}
              </button>
            ) : (
              <Link className="nav-pill-btn" to="/login" onClick={closeMenu}>
                {vi ? 'Đăng nhập' : 'Sign in'}
              </Link>
            )
          ) : null}

          <button
            className="menu-toggle"
            type="button"
            onClick={() => setMenuOpen((current) => !current)}
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
          >
            {menuOpen ? (vi ? 'Đóng' : 'Close') : 'Menu'}
          </button>
        </div>
      </header>

      <div className={`searchbox${searchOpen ? ' open' : ''}`} id="searchBox">
        <form className="searchbox-form" onSubmit={handleSearchSubmit}>
          <input
            ref={searchInputRef}
            id="searchInput"
            type="search"
            value={searchText}
            onChange={handleSearchChange}
            placeholder={
              vi
                ? 'Tìm kiếm bài viết, chủ đề, công nghệ...'
                : 'Search articles, topics, technologies...'
            }
          />
          {location.pathname !== '/' && location.pathname !== '/blog' ? (
            <button type="submit" className="searchbox-submit">
              {vi ? 'Tìm' : 'Search'}
            </button>
          ) : null}
        </form>
      </div>

      <main className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <Link className="brand" to="/">
          <i aria-hidden="true" />
          DevBlog
        </Link>
        <span>
          Develop by <b>Giangmintran</b>. © 2026 DevBlog.
        </span>
        <span>{vi ? 'Viết cho những tâm hồn tò mò.' : 'Built for curious minds.'}</span>
      </footer>
    </div>
  )
}
