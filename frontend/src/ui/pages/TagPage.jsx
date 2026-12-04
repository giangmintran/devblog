import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { postRepository } from '../../infra/postRepositoryFactory'
import { getPostsByTag } from '../../domain/posts/useCases'
import { PostCard } from '../components/PostCard'
import { Breadcrumb } from '../components/Breadcrumb'
import { useLanguage } from '../context/LanguageContext'
import { isVietnamese } from '../utils/locale'

export function TagPage() {
  const { tag = '' } = useParams()
  const { language } = useLanguage()
  const vi = isVietnamese(language)
  const [posts, setPosts] = useState([])
  const decodedTag = decodeURIComponent(tag)

  useEffect(() => {
    async function load() {
      const results = await getPostsByTag(postRepository, decodedTag, { locale: language })
      setPosts(results)
    }

    load()
  }, [decodedTag, language])

  return (
    <section className="inner-page">
      <Breadcrumb
        crumbs={[
          { label: vi ? 'Trang chủ' : 'Home', to: '/' },
          { label: 'Blog', to: '/blog' },
          { label: `#${decodedTag}` },
        ]}
      />
      <div className="section-head">
        <div>
          <div className="eyebrow">{vi ? 'Chủ đề được gắn thẻ' : 'Tagged Archive'}</div>
          <h1 className="page-title">{vi ? `Thẻ: #${decodedTag}` : `Tag: #${decodedTag}`}</h1>
        </div>
        <Link className="small-link" to="/blog">
          {vi ? 'Quay lại blog ↗' : 'Back to blog ↗'}
        </Link>
      </div>

      {posts.length > 0 ? (
        <div className="article-grid">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} layout="vertical" />
          ))}
        </div>
      ) : (
        <div className="empty">
          {vi ? 'Chưa có bài viết nào cho thẻ này.' : 'No articles found for this tag.'}
        </div>
      )}
    </section>
  )
}
