import { Link } from 'react-router-dom'
import { getPostPath } from '../utils/postPath'
import { useLanguage } from '../context/LanguageContext'
import { formatDateByLanguage, isVietnamese } from '../utils/locale'
import { getUnsplashFallbackCover } from '../utils/unsplash'

const MAX_TAGS = 3

function formatCategoryLabel(category, source) {
  if (category) {
    return String(category).replace(/-/g, ' ')
  }
  return source === 'dev-life' ? "Dev's Life" : 'Engineering'
}

export function PostCard({ post, layout = 'horizontal' }) {
  const { language } = useLanguage()
  const vi = isVietnamese(language)
  const coverSrc = post.coverImage || getUnsplashFallbackCover(post.slug || post.id, post.source)
  const isHorizontal = layout === 'horizontal' && coverSrc
  const visibleTags = (post.tags || []).slice(0, MAX_TAGS)
  const extraCount = (post.tags || []).length - MAX_TAGS
  const categoryLabel = formatCategoryLabel(post.category, post.source)

  return (
    <article className={`card${isHorizontal ? ' card-horizontal' : ''}`}>
      {coverSrc ? (
        isHorizontal ? (
          <Link to={getPostPath(post)} className="card-cover-link" tabIndex={-1} aria-hidden="true">
            <img
              className="card-cover"
              src={coverSrc}
              alt={vi ? `Ảnh bìa cho ${post.title}` : `Cover for ${post.title}`}
              loading="lazy"
            />
          </Link>
        ) : (
          <Link to={getPostPath(post)} className="card-cover-link" tabIndex={-1} aria-hidden="true">
            <img
              className="card-cover card-cover-full"
              src={coverSrc}
              alt={vi ? `Ảnh bìa cho ${post.title}` : `Cover for ${post.title}`}
              loading="lazy"
            />
          </Link>
        )
      ) : null}
      <div className="card-body">
        <p className="card-meta">
          <span>{categoryLabel}</span>
          <span>·</span>
          <span>{post.readingTimeMinutes || 5} {vi ? 'phút đọc' : 'min read'}</span>
          <span>·</span>
          <span>{formatDateByLanguage(post.publishedAt, language)}</span>
        </p>
        <h3 className="card-title">
          <Link to={getPostPath(post)}>{post.title}</Link>
        </h3>
        <p className="card-summary">{post.summary}</p>
        <div className="card-footer">
          <ul className="tag-list" aria-label={vi ? 'Thẻ bài viết' : 'Post tags'}>
            {visibleTags.map((tag) => (
              <li key={tag}>
                <Link to={`/tags/${encodeURIComponent(tag.toLowerCase())}`}>#{tag}</Link>
              </li>
            ))}
            {extraCount > 0 ? <li className="tag-extra">+{extraCount}</li> : null}
          </ul>
          <Link className="small-link" to={getPostPath(post)}>
            {vi ? 'Đọc tiếp ↗' : 'Read more ↗'}
          </Link>
        </div>
      </div>
    </article>
  )
}
