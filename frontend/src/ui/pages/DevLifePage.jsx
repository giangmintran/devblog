import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { postRepository } from '../../infra/postRepositoryFactory'
import { getPublishedPostsBySource } from '../../domain/posts/useCases'
import { PostCard } from '../components/PostCard'
import { Breadcrumb } from '../components/Breadcrumb'
import { useLanguage } from '../context/LanguageContext'
import { isVietnamese } from '../utils/locale'

export function DevLifePage() {
  const { language } = useLanguage()
  const vi = isVietnamese(language)
  const [posts, setPosts] = useState([])
  const [activeTag, setActiveTag] = useState('all')

  useEffect(() => {
    async function load() {
      const allPosts = await getPublishedPostsBySource(postRepository, 'dev-life', { locale: language })
      setPosts(allPosts)
    }

    load()
  }, [language])

  const tagCounts = useMemo(() => {
    const counts = new Map()

    for (const post of posts) {
      for (const tag of post.tags) {
        const key = tag.toLowerCase()
        const current = counts.get(key)

        if (current) {
          current.count += 1
        } else {
          counts.set(key, { key, label: tag, count: 1 })
        }
      }
    }

    return [...counts.values()].sort((a, b) => b.count - a.count)
  }, [posts])

  const filteredPosts = useMemo(() => {
    if (activeTag === 'all') {
      return posts
    }

    return posts.filter((post) => post.tags.some((tag) => tag.toLowerCase() === activeTag))
  }, [posts, activeTag])

  return (
    <section className="inner-page">
      <Breadcrumb crumbs={[
        { label: vi ? 'Trang chủ' : 'Home', to: '/' },
        { label: "Dev's Life" },
      ]} />
      <div className="editorial-hero-split">
        <div>
          <p className="eyebrow">Beyond Code</p>
          <h1 className="page-title">Dev&apos;s Life</h1>
          <p className="page-intro">
            {vi
              ? 'Câu chuyện, bài học và góc nhìn về sự nghiệp, làm việc nhóm và cuộc sống của một lập trình viên.'
              : 'Stories, habits, and lessons around teamwork, career growth, and sustainable engineering life.'}
          </p>
        </div>
        <div>
          <img
            src="/images/dev-life-balance.jpg"
            alt={vi ? 'Minh họa cân bằng công việc và cuộc sống của lập trình viên' : 'Illustration representing work life balance for developers'}
            loading="lazy"
          />
        </div>
      </div>

      <div className="section-head">
        <div>
          <div className="eyebrow">{vi ? 'Góc nhìn & Trải nghiệm' : 'Stories & Reflections'}</div>
          <h2>{vi ? 'Bài viết' : 'Articles'}</h2>
        </div>
        <Link className="small-link" to="/blog">{vi ? 'Xem tất cả bài viết ↗' : 'View all posts ↗'}</Link>
      </div>

      {posts.length ? (
        <div className="blog-layout">
          <aside className="blog-sidebar" aria-label={vi ? 'Menu thẻ Dev Life' : 'DevLife tag menu'}>
            <div className="sidebar-section">
              <h2>Tags</h2>
              <ul>
                <li>
                  <button
                    type="button"
                    className={activeTag === 'all' ? 'active' : ''}
                    onClick={() => setActiveTag('all')}
                  >
                    {vi ? `Tất cả (${posts.length})` : `All (${posts.length})`}
                  </button>
                </li>
                {tagCounts.map((tag) => (
                  <li key={tag.key}>
                    <button
                      type="button"
                      className={activeTag === tag.key ? 'active' : ''}
                      onClick={() => setActiveTag(tag.key)}
                    >
                      #{tag.label} ({tag.count})
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <div className="blog-content">
            <p className="results-count">{vi ? `${filteredPosts.length} bài viết` : `${filteredPosts.length} post(s)`}</p>
            <div className="blog-post-list">
              {filteredPosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <p>{vi ? 'Chưa có bài Dev Life. Hãy thêm file Markdown trong src/content/dev-life.' : 'No Dev\'s Life posts yet. Add Markdown files inside src/content/dev-life.'}</p>
      )}
    </section>
  )
}
