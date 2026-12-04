import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Breadcrumb } from '../components/Breadcrumb'
import { PostCard } from '../components/PostCard'
import { fetchBookmarkedPosts } from '../../infra/api/interactionApi'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { isVietnamese } from '../utils/locale'

export function BookmarksPage() {
  const { language } = useLanguage()
  const vi = isVietnamese(language)
  const { user, loading: authLoading } = useAuth()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (authLoading || !user) {
      return
    }

    let active = true

    async function load() {
      setLoading(true)
      setError('')
      try {
        const list = await fetchBookmarkedPosts(language)
        if (active) setPosts(list)
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [user, authLoading, language])

  return (
    <section className="inner-page">
      <Breadcrumb crumbs={[
        { label: vi ? 'Trang chủ' : 'Home', to: '/' },
        { label: vi ? 'Bài đã lưu' : 'Bookmarks' },
      ]} />

      <div className="section-head">
        <div>
          <div className="eyebrow">{vi ? 'Danh sách đọc cá nhân' : 'Personal Reading List'}</div>
          <h1 className="page-title">{vi ? 'Bài viết đã lưu' : 'Saved Bookmarks'}</h1>
        </div>
        <Link className="small-link" to="/blog">{vi ? 'Khám phá thêm ↗' : 'Browse blog ↗'}</Link>
      </div>

      {!user && !authLoading ? (
        <article className="panel">
          <p>{vi ? 'Bạn cần đăng nhập để xem danh sách bài viết đã lưu.' : 'Please sign in to view your saved bookmarks.'}</p>
          <Link className="button-primary" to="/login">{vi ? 'Đăng nhập' : 'Sign in'}</Link>
        </article>
      ) : loading || authLoading ? (
        <p className="muted-note">{vi ? 'Đang tải...' : 'Loading bookmarks...'}</p>
      ) : error ? (
        <p className="form-error">{error}</p>
      ) : posts.length === 0 ? (
        <article className="panel">
          <p>{vi ? 'Bạn chưa lưu bài viết nào.' : 'You have not bookmarked any posts yet.'}</p>
        </article>
      ) : (
        <div className="article-grid">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} layout="vertical" />
          ))}
        </div>
      )}
    </section>
  )
}
