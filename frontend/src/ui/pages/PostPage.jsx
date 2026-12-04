import { useCallback, useEffect, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { isApiProvider, postRepository } from '../../infra/postRepositoryFactory'
import {
  incrementPostView,
  togglePostBookmark,
  togglePostLike,
} from '../../infra/api/interactionApi'
import { getPostBySlug, getPublishedPosts } from '../../domain/posts/useCases'
import { getPostPath } from '../utils/postPath'
import { Breadcrumb } from '../components/Breadcrumb'
import { CommentsSection } from '../components/CommentsSection'
import { useLanguage } from '../context/LanguageContext'
import { useAuth } from '../context/AuthContext'
import { formatDateByLanguage, isVietnamese } from '../utils/locale'
import { getUnsplashFallbackCover } from '../utils/unsplash'

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

export function PostPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const { language } = useLanguage()
  const { user } = useAuth()
  const vi = isVietnamese(language)
  const [post, setPost] = useState(null)
  const [allPosts, setAllPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [viewCount, setViewCount] = useState(0)
  const [likeCount, setLikeCount] = useState(0)
  const [hasLiked, setHasLiked] = useState(false)
  const [hasBookmarked, setHasBookmarked] = useState(false)
  const [commentCount, setCommentCount] = useState(0)
  const [actionBusy, setActionBusy] = useState(false)

  const decodedSlug = decodeURIComponent(slug)

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      try {
        const [data, publishedPosts] = await Promise.all([
          getPostBySlug(postRepository, decodedSlug, { locale: language }),
          getPublishedPosts(postRepository, { locale: language }),
        ])

        if (!active) return
        setPost(data)
        setAllPosts(publishedPosts)

        if (data) {
          setViewCount(data.viewCount ?? 0)
          setLikeCount(data.likeCount ?? 0)
          setHasLiked(Boolean(data.hasLiked))
          setHasBookmarked(Boolean(data.hasBookmarked))
          setCommentCount(data.commentCount ?? 0)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [decodedSlug, language])

  useEffect(() => {
    if (!isApiProvider || !post?.slug) return

    const viewSessionKey = `devblog-viewed:${post.slug}`
    if (sessionStorage.getItem(viewSessionKey)) return
    sessionStorage.setItem(viewSessionKey, '1')

    incrementPostView(post.slug)
      .then((res) => {
        if (typeof res?.viewCount === 'number') {
          setViewCount(res.viewCount)
        }
      })
      .catch(() => {})
  }, [post?.slug])

  const handleToggleLike = useCallback(async () => {
    if (!post || actionBusy) return
    setActionBusy(true)
    try {
      const res = await togglePostLike(post.slug)
      setHasLiked(Boolean(res.liked))
      setLikeCount(Number(res.likeCount ?? 0))
    } finally {
      setActionBusy(false)
    }
  }, [post, actionBusy])

  const handleToggleBookmark = useCallback(async () => {
    if (!post || actionBusy) return
    if (!user) {
      navigate('/login')
      return
    }
    setActionBusy(true)
    try {
      const res = await togglePostBookmark(post.slug)
      setHasBookmarked(Boolean(res.bookmarked))
    } finally {
      setActionBusy(false)
    }
  }, [post, actionBusy, user, navigate])

  const relatedPosts = useMemo(() => {
    if (!post) {
      return []
    }

    const currentTags = new Set(post.tags.map((tag) => tag.toLowerCase()))
    const scoredCandidates = allPosts
      .filter((candidate) => candidate.slug !== post.slug)
      .map((candidate) => {
        const sharedTags = candidate.tags.filter((tag) => currentTags.has(tag.toLowerCase())).length
        const score = sharedTags * 10 + (candidate.source === post.source ? 3 : 0)

        return {
          candidate,
          score,
        }
      })
      .sort((a, b) => b.score - a.score || new Date(b.candidate.publishedAt) - new Date(a.candidate.publishedAt))

    const matched = scoredCandidates.filter((item) => item.score > 0).map((item) => item.candidate)

    if (matched.length >= 5) {
      return matched.slice(0, 5)
    }

    const fallback = scoredCandidates
      .filter((item) => item.score === 0 && item.candidate.source === post.source)
      .map((item) => item.candidate)

    return [...matched, ...fallback].slice(0, 5)
  }, [post, allPosts])

  if (loading) {
    return (
      <section className="inner-page">
        <p className="muted-note">{vi ? 'Đang tải bài viết...' : 'Loading article...'}</p>
      </section>
    )
  }

  if (!post) {
    return (
      <section className="inner-page">
        <h1 className="page-title">{vi ? 'Không tìm thấy nội dung' : 'Post not found'}</h1>
        <p className="page-intro">{vi ? 'Bài viết không tồn tại hoặc chưa được xuất bản.' : 'This article does not exist or is not published.'}</p>
        <div className="hero-actions">
          <Link className="small-link" to="/blog">{vi ? 'Quay lại blog ↗' : 'Back to blog ↗'}</Link>
        </div>
      </section>
    )
  }

  return (
    <article className="post-layout inner-page">
      <div className="post-main">
        <Breadcrumb crumbs={[
          { label: vi ? 'Trang chủ' : 'Home', to: '/' },
          post.source === 'dev-life'
            ? { label: vi ? 'Dev\'s life' : "Dev's Life", to: '/dev-life' }
            : { label: 'Blog', to: '/blog' },
          { label: post.title },
        ]} />
        <p className="eyebrow">{post.category}</p>
        <h1 className="page-title">{post.title}</h1>
        <p className="post-meta">
          <span>{formatDateByLanguage(post.publishedAt, language)}</span>
          <span>• {post.readingTimeMinutes} {vi ? 'phút đọc' : 'min read'}</span>
          {isApiProvider ? (
            <>
              <span>• {viewCount} {vi ? 'lượt xem' : 'views'}</span>
              <span>• {commentCount} {vi ? 'bình luận' : 'comments'}</span>
            </>
          ) : null}
        </p>

        {isApiProvider ? (
          <div className="post-engagement-bar">
            <button
              type="button"
              className={`engagement-btn${hasLiked ? ' is-active' : ''}`}
              onClick={handleToggleLike}
              disabled={actionBusy}
            >
              ♥ {vi ? 'Thích' : 'Like'} ({likeCount})
            </button>
            <button
              type="button"
              className={`engagement-btn${hasBookmarked ? ' is-active' : ''}`}
              onClick={handleToggleBookmark}
              disabled={actionBusy}
            >
              ★ {hasBookmarked ? (vi ? 'Đã lưu' : 'Bookmarked') : (vi ? 'Lưu bài' : 'Bookmark')}
            </button>
          </div>
        ) : null}

        {(() => {
          const coverSrc = post.coverImage || getUnsplashFallbackCover(post.slug || post.id, post.source)
          return coverSrc ? (
            <img className="post-cover" src={coverSrc} alt={vi ? `Ảnh bìa cho ${post.title}` : `Cover for ${post.title}`} loading="lazy" />
          ) : null
        })()}

        <div className="post-content">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeHighlight]}
            components={{
              h2: ({ children }) => {
                const text = children?.toString() ?? ''
                const id = slugify(text)
                return <h2 id={id}>{children}</h2>
              },
              h3: ({ children }) => {
                const text = children?.toString() ?? ''
                const id = slugify(text)
                return <h3 id={id}>{children}</h3>
              },
              table: ({ children }) => (
                <div className="post-content-table-wrap">
                  <table>{children}</table>
                </div>
              ),
            }}
          >
            {post.content}
          </ReactMarkdown>
        </div>

        {isApiProvider ? (
          <CommentsSection
            slug={post.slug}
            language={language}
            onCountChange={setCommentCount}
          />
        ) : null}
      </div>

      <aside className="post-toc" aria-label={vi ? 'Bài viết liên quan' : 'Related posts'}>
        <h2>{vi ? 'Bài viết liên quan' : 'Related posts'}</h2>
        {relatedPosts.length ? (
          <ul>
            {relatedPosts.map((item) => (
              <li key={item.id}>
                <Link to={getPostPath(item)}>{item.title}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="related-empty">{vi ? 'Chưa có bài viết liên quan.' : 'No related posts yet.'}</p>
        )}
      </aside>
    </article>
  )
}
