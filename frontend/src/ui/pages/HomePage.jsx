import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { postRepository } from '../../infra/postRepositoryFactory'
import { getPublishedPosts } from '../../domain/posts/useCases'
import { getPostPath } from '../utils/postPath'
import { useLanguage } from '../context/LanguageContext'
import { isVietnamese } from '../utils/locale'
import { getUnsplashFallbackCover } from '../utils/unsplash'

const HERO_IMAGE_URL =
  'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85'

const TOPIC_FILTERS = [
  {
    id: 'all',
    labelEn: 'All stories',
    labelVi: 'Tất cả bài viết',
  },
  {
    id: 'fundamentals',
    labelEn: 'Fundamentals',
    labelVi: 'Nền tảng',
    categories: ['dsa', 'oop-design', 'concurrency', 'memory', 'clean-code', 'design-patterns', 'error-handling'],
    tags: ['programming fundamentals', 'dsa', 'oop', 'clean code', 'refactoring', 'design patterns'],
  },
  {
    id: 'backend',
    labelEn: 'Backend',
    labelVi: 'Backend',
    categories: ['backend'],
    tags: ['backend', 'api', 'rest', 'graphql', 'microservices', 'http'],
  },
  {
    id: 'frontend',
    labelEn: 'Frontend',
    labelVi: 'Frontend',
    categories: ['frontend'],
    tags: ['frontend', 'react', 'css', 'ui'],
  },
  {
    id: 'system',
    labelEn: 'System Design',
    labelVi: 'System Design',
    categories: ['system-design'],
    tags: ['system design', 'architecture', 'scalability', 'distributed'],
  },
  {
    id: 'database',
    labelEn: 'Database',
    labelVi: 'Cơ sở dữ liệu',
    categories: ['database'],
    tags: ['database', 'sql', 'nosql'],
  },
  {
    id: 'devops-security',
    labelEn: 'DevOps & Security',
    labelVi: 'DevOps & Bảo mật',
    categories: ['devops', 'security', 'testing'],
    tags: ['devops', 'security', 'testing', 'http', 'https', 'deployment'],
  },
  {
    id: 'dev-life',
    labelEn: "Dev's Life",
    labelVi: "Dev's Life",
    sources: ['dev-life'],
    categories: ['dev-life'],
    tags: ['work-life', 'team', 'productivity', 'career'],
  },
]

function formatCategoryBadge(post) {
  if (post?.category) {
    return String(post.category).replace(/-/g, ' ')
  }
  return post?.source === 'dev-life' ? "Dev's Life" : 'Engineering'
}

function matchesTopic(post, topicId) {
  if (topicId === 'all') return true
  const topic = TOPIC_FILTERS.find((item) => item.id === topicId)
  if (!topic) return true

  const category = String(post.category || '').toLowerCase()
  const source = String(post.source || '').toLowerCase()
  const tags = (post.tags || []).map((t) => String(t).toLowerCase())

  if (topic.sources?.includes(source)) return true
  if (topic.categories?.includes(category)) return true
  if (topic.tags?.some((tag) => tags.includes(tag))) return true
  return false
}

export function HomePage() {
  const { language } = useLanguage()
  const vi = isVietnamese(language)
  const [searchParams] = useSearchParams()
  const searchQuery = (searchParams.get('q') || '').trim().toLowerCase()

  const [posts, setPosts] = useState([])
  const [activeTopic, setActiveTopic] = useState('all')
  const [email, setEmail] = useState('')
  const [subscribeMsg, setSubscribeMsg] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      const publishedPosts = await getPublishedPosts(postRepository, { locale: language })
      if (active) {
        setPosts(publishedPosts)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [language])

  const featuredPost = posts[0] ?? null
  const sidePosts = useMemo(() => posts.slice(1, 4), [posts])

  const latestDateLabel = useMemo(() => {
    if (!featuredPost?.publishedAt) {
      return vi ? 'Tháng 12, 2026' : 'December 2026'
    }
    return new Date(featuredPost.publishedAt).toLocaleDateString(vi ? 'vi-VN' : 'en-US', {
      month: 'long',
      year: 'numeric',
    })
  }, [featuredPost, vi])

  const topicGridPosts = useMemo(() => {
    const basePool =
      activeTopic === 'all' && !searchQuery && posts.length > 7
        ? posts.slice(4)
        : posts

    return basePool
      .filter((post) => {
        if (!matchesTopic(post, activeTopic)) return false
        if (!searchQuery) return true
        const haystack = [
          post.title,
          post.summary,
          post.category,
          (post.tags || []).join(' '),
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(searchQuery)
      })
      .slice(0, 6)
  }, [posts, activeTopic, searchQuery])

  function handleSubscribe(event) {
    event.preventDefault()
    if (!email.trim()) return
    setSubscribeMsg(
      vi
        ? 'Cảm ơn bạn! Yêu cầu đăng ký bản tin của bạn đã được ghi nhận.'
        : 'Thank you! Your subscription request has been received.',
    )
    setEmail('')
  }

  return (
    <div id="home">
      <section className="hero">
        <div>
          <div className="eyebrow">
            {vi ? 'Ý tưởng · Kỹ thuật · Công nghệ' : 'Ideas · Engineering · Technology'}
          </div>
          <h1>
            {vi ? (
              <>
                <span className="serif hero-italic">Vượt qua dòng code:</span>
                <br />
                Ý tưởng kiến tạo
                <br />
                tương lai.
              </>
            ) : (
              <>
                <span className="serif hero-italic">Beyond the code:</span>
                <br />
                Ideas that build
                <br />
                the future.
              </>
            )}
          </h1>
          <p className="intro">
            {vi
              ? 'Nơi dành cho những tâm hồn tò mò và lập trình viên đam mê kỹ thuật. Khám phá kiến trúc phần mềm, công nghệ mới và học hỏi từ trải nghiệm thực tế.'
              : 'A place for curious minds and passionate developers. Explore software engineering, discover new technologies, and learn from real-world experiences.'}
          </p>
          <div className="chips">
            <Link className="chip" to="/blog">
              {vi ? 'Kỹ thuật phần mềm' : 'Engineering'}
            </Link>
            <Link className="chip" to="/dev-life">
              Dev&apos;s Life
            </Link>
            <span className="chip">
              {posts.length} {vi ? 'bài viết' : 'articles'}
            </span>
          </div>
          <div className="hero-art" aria-hidden="true">
            <svg viewBox="0 0 500 120" fill="none" stroke="var(--muted)" strokeWidth="1">
              <path d="M15 30 C80 -3 400 -3 480 30 C400 64 80 64 15 30Z" />
              <path d="M15 42 C80 9 400 9 480 42 C400 76 80 76 15 42Z" />
              <path d="M15 54 C80 21 400 21 480 54 C400 88 80 88 15 54Z" />
              <path d="M15 66 C80 33 400 33 480 66 C400 100 80 100 15 66Z" />
              <path d="M15 78 C80 45 400 45 480 78 C400 112 80 112 15 78Z" />
            </svg>
          </div>
        </div>

        <div>
          <img
            className="hero-image"
            src={HERO_IMAGE_URL}
            alt={vi ? 'Không gian làm việc của lập trình viên' : 'Developer workspace'}
          />
          <div className="hero-caption">
            <div>
              <div className="caption-label">{vi ? 'Chuỗi bài nổi bật' : 'Featured Series'}</div>
              <strong>{vi ? 'Nhật ký Kỹ thuật' : 'Engineering Journal'}</strong>
            </div>
            <div>
              <div className="caption-label">{vi ? 'Cập nhật' : 'Updated'}</div>
              <strong>{latestDateLabel}</strong>
            </div>
          </div>
        </div>
      </section>

      {featuredPost ? (
        <section className="section" id="articles">
          <div className="section-head">
            <div>
              <div className="eyebrow">{vi ? 'Câu chuyện mới nhất' : 'The latest stories'}</div>
              <h2>{vi ? 'Lựa chọn biên tập.' : "Editor's picks."}</h2>
            </div>
            <Link className="small-link" to="/blog">
              {vi ? 'Khám phá tất cả bài viết ↗' : 'Explore all articles ↗'}
            </Link>
          </div>

          <div className="featured-grid">
            <article className="feature-main">
              <Link to={getPostPath(featuredPost)} className="feature-img-link" tabIndex={-1} aria-hidden="true">
                <img
                  className="feature-img"
                  src={
                    featuredPost.coverImage ||
                    getUnsplashFallbackCover(featuredPost.slug || featuredPost.id, featuredPost.source)
                  }
                  alt={featuredPost.title}
                />
              </Link>
              <div className="post-meta">
                <span>01 / {formatCategoryBadge(featuredPost)}</span>
                <span>·</span>
                <span>
                  {featuredPost.readingTimeMinutes || 5} {vi ? 'PHÚT ĐỌC' : 'MIN READ'}
                </span>
              </div>
              <h3 className="post-title">
                <Link to={getPostPath(featuredPost)}>{featuredPost.title}</Link>
              </h3>
              <p className="post-desc">{featuredPost.summary}</p>
              <Link className="small-link" to={getPostPath(featuredPost)}>
                {vi ? 'Đọc bài viết ↗' : 'Read article ↗'}
              </Link>
            </article>

            <div>
              {sidePosts.map((post) => (
                <article key={post.id} className="side-post">
                  <Link to={getPostPath(post)} tabIndex={-1} aria-hidden="true">
                    <img
                      src={
                        post.coverImage ||
                        getUnsplashFallbackCover(post.slug || post.id, post.source)
                      }
                      alt={post.title}
                      loading="lazy"
                    />
                  </Link>
                  <div>
                    <div className="post-meta">
                      <span>{formatCategoryBadge(post)}</span>
                      <span>·</span>
                      <span>
                        {post.readingTimeMinutes || 5} {vi ? 'PHÚT' : 'MIN'}
                      </span>
                    </div>
                    <h3 className="post-title">
                      <Link to={getPostPath(post)}>{post.title}</Link>
                    </h3>
                    <p className="post-desc">{post.summary}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section" id="categories">
        <div className="section-head">
          <div>
            <div className="eyebrow">{vi ? 'Duyệt theo chủ đề' : 'Browse by interest'}</div>
            <h2>{vi ? 'Khám phá chủ đề.' : 'Explore topics.'}</h2>
          </div>
          <Link className="small-link" to="/blog">
            {vi ? 'Xem toàn bộ kho lưu trữ ↗' : 'View full archive ↗'}
          </Link>
        </div>

        <div className="categories" role="tablist" aria-label={vi ? 'Lọc theo chủ đề' : 'Filter by topic'}>
          {TOPIC_FILTERS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              className={`cat${activeTopic === topic.id ? ' active' : ''}`}
              onClick={() => setActiveTopic(topic.id)}
              aria-pressed={activeTopic === topic.id}
            >
              {vi ? topic.labelVi : topic.labelEn}
            </button>
          ))}
        </div>

        {topicGridPosts.length > 0 ? (
          <div className="article-grid" id="all">
            {topicGridPosts.map((post) => (
              <article key={post.id} className="article-card">
                <Link to={getPostPath(post)} className="article-card-img-link" tabIndex={-1} aria-hidden="true">
                  <img
                    src={
                      post.coverImage ||
                      getUnsplashFallbackCover(post.slug || post.id, post.source)
                    }
                    alt={post.title}
                    loading="lazy"
                  />
                </Link>
                <div className="post-meta">
                  <span>{formatCategoryBadge(post)}</span>
                  <span>·</span>
                  <span>
                    {post.readingTimeMinutes || 5} {vi ? 'PHÚT ĐỌC' : 'MIN READ'}
                  </span>
                </div>
                <h3 className="post-title">
                  <Link to={getPostPath(post)}>{post.title}</Link>
                </h3>
                <p className="post-desc">{post.summary}</p>
                <div className="card-footer">
                  <Link className="small-link" to={getPostPath(post)}>
                    {vi ? 'Đọc tiếp ↗' : 'Read more ↗'}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty" id="empty">
            {vi
              ? 'Không tìm thấy bài viết phù hợp. Hãy thử từ khóa hoặc chủ đề khác.'
              : 'No articles found. Try another keyword or topic.'}
          </div>
        )}
      </section>

      <section className="newsletter" id="about">
        <div>
          <div className="eyebrow">{vi ? 'Bản tin DevBlog' : 'The DevBlog newsletter'}</div>
          <h2 className="serif">
            {vi ? (
              <>
                Ý tưởng hay,
                <br />
                gửi định kỳ.
              </>
            ) : (
              <>
                Good ideas,
                <br />
                delivered occasionally.
              </>
            )}
          </h2>
        </div>
        <div>
          <p>
            {vi
              ? 'Những bài viết chọn lọc về kỹ thuật phần mềm, công nghệ và nghệ thuật xây dựng sản phẩm chất lượng. Không ồn ào, chỉ những ý tưởng hữu ích.'
              : 'Thoughtful articles on software engineering, technology and the craft of building great products. No noise, just useful ideas.'}
          </p>
          <form className="email-form" id="newsletterForm" onSubmit={handleSubscribe}>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={vi ? 'Địa chỉ email của bạn' : 'Your email address'}
            />
            <button type="submit">{vi ? 'Đăng ký ↗' : 'Subscribe ↗'}</button>
          </form>
          {subscribeMsg ? (
            <p className="newsletter-msg" id="subscribeMsg" aria-live="polite">
              {subscribeMsg}
            </p>
          ) : (
            <p className="newsletter-msg" id="subscribeMsg" aria-live="polite" />
          )}
        </div>
      </section>
    </div>
  )
}
