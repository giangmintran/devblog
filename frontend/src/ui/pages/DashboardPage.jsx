import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Breadcrumb } from '../components/Breadcrumb'
import {
  createAdminPost,
  deleteAdminPost,
  fetchAdminComments,
  fetchAdminContactMessages,
  fetchAdminPostById,
  fetchAdminPosts,
  fetchAdminStats,
  fetchRandomUnsplashCover,
  moderateAdminComment,
  updateAdminContactStatus,
  updateAdminPost,
} from '../../infra/api/adminApi'
import { deletePostComment } from '../../infra/api/interactionApi'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { isVietnamese } from '../utils/locale'

const EMPTY_FORM = {
  id: null,
  slug: '',
  source: 'posts',
  category: 'software-engineering',
  tagsText: '',
  seriesId: '',
  status: 'draft',
  coverImage: '',
  canonicalUrl: '',
  publishedAt: new Date().toISOString().slice(0, 10),
  translations: {
    en: { title: '', summary: '', content: '' },
    vi: { title: '', summary: '', content: '' },
  },
}

export function DashboardPage() {
  const { language } = useLanguage()
  const vi = isVietnamese(language)
  const { user, isAdmin, loading: authLoading } = useAuth()

  const [activeTab, setActiveTab] = useState('overview')
  const [stats, setStats] = useState(null)
  const [posts, setPosts] = useState([])
  const [comments, setComments] = useState([])
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [editorLocale, setEditorLocale] = useState('en')
  const [showPreview, setShowPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pickingCover, setPickingCover] = useState(false)

  const loadDashboardData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [statsData, postsData, commentsData, messagesData] = await Promise.all([
        fetchAdminStats(),
        fetchAdminPosts(),
        fetchAdminComments(),
        fetchAdminContactMessages(),
      ])
      setStats(statsData)
      setPosts(postsData)
      setComments(commentsData)
      setMessages(messagesData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) {
      loadDashboardData()
    }
  }, [isAdmin, loadDashboardData])

  function startNewPost() {
    setForm({
      ...EMPTY_FORM,
      publishedAt: new Date().toISOString().slice(0, 10),
      translations: {
        en: { title: '', summary: '', content: '' },
        vi: { title: '', summary: '', content: '' },
      },
    })
    setEditorLocale('en')
    setShowPreview(false)
    setEditing(true)
    setNotice('')
    setError('')
  }

  async function startEditPost(id) {
    setError('')
    setNotice('')
    try {
      const fullPost = await fetchAdminPostById(id)
      setForm({
        id: fullPost.id,
        slug: fullPost.slug,
        source: fullPost.source || 'posts',
        category: fullPost.category || 'software-engineering',
        tagsText: (fullPost.tags || []).join(', '),
        seriesId: fullPost.seriesId || '',
        status: fullPost.status || 'draft',
        coverImage: fullPost.coverImage || '',
        canonicalUrl: fullPost.canonicalUrl || '',
        publishedAt: fullPost.publishedAt || new Date().toISOString().slice(0, 10),
        translations: {
          en: {
            title: fullPost.translations?.en?.title || '',
            summary: fullPost.translations?.en?.summary || '',
            content: fullPost.translations?.en?.content || '',
          },
          vi: {
            title: fullPost.translations?.vi?.title || '',
            summary: fullPost.translations?.vi?.summary || '',
            content: fullPost.translations?.vi?.content || '',
          },
        },
      })
      setEditorLocale('en')
      setShowPreview(false)
      setEditing(true)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleSavePost(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')

    const tags = form.tagsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)

    const translations = {}
    if (form.translations.en.title.trim()) {
      translations.en = form.translations.en
    }
    if (form.translations.vi.title.trim()) {
      translations.vi = form.translations.vi
    }

    const payload = {
      slug: form.slug.trim(),
      source: form.source,
      category: form.category.trim(),
      tags,
      seriesId: form.seriesId.trim(),
      status: form.status,
      coverImage: form.coverImage.trim(),
      canonicalUrl: form.canonicalUrl.trim(),
      publishedAt: form.publishedAt,
      translations,
    }

    try {
      if (form.id) {
        await updateAdminPost(form.id, payload)
        setNotice(vi ? 'Đã cập nhật bài viết.' : 'Post updated.')
      } else {
        await createAdminPost(payload)
        setNotice(vi ? 'Đã tạo bài viết mới.' : 'Post created.')
      }
      setEditing(false)
      await loadDashboardData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeletePost(id) {
    if (!window.confirm(vi ? 'Xoá bài viết này?' : 'Delete this post permanently?')) {
      return
    }
    try {
      await deleteAdminPost(id)
      setNotice(vi ? 'Đã xoá bài viết.' : 'Post deleted.')
      await loadDashboardData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleRandomUnsplashCover() {
    setPickingCover(true)
    setError('')
    try {
      const url = await fetchRandomUnsplashCover({
        source: form.source,
        exclude: form.coverImage,
      })
      setForm((prev) => ({ ...prev, coverImage: url }))
      setNotice(vi ? 'Đã chọn ảnh Unsplash ngẫu nhiên.' : 'Picked a random Unsplash cover.')
    } catch (err) {
      setError(err.message)
    } finally {
      setPickingCover(false)
    }
  }

  async function handleModerateComment(id, status) {
    try {
      const updated = await moderateAdminComment(id, status)
      setComments((prev) => prev.map((c) => (c.id === id ? { ...c, status: updated.status } : c)))
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDeleteComment(id) {
    try {
      await deletePostComment(id)
      setComments((prev) => prev.filter((c) => c.id !== id))
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleMessageStatus(id, status) {
    try {
      const updated = await updateAdminContactStatus(id, status)
      setMessages((prev) => prev.map((m) => (m.id === id ? updated : m)))
      loadDashboardData()
    } catch (err) {
      setError(err.message)
    }
  }

  if (authLoading) {
    return <p className="muted-note inner-page">{vi ? 'Đang kiểm tra phiên đăng nhập...' : 'Checking session...'}</p>
  }

  if (!user) {
    return (
      <section className="inner-page">
        <Breadcrumb crumbs={[{ label: 'Home', to: '/' }, { label: 'Dashboard' }]} />
        <article className="panel">
          <h1>{vi ? 'Đăng nhập để truy cập Dashboard' : 'Sign in to Access Dashboard'}</h1>
          <p>{vi ? 'Khu vực quản trị yêu cầu tài khoản Admin.' : 'The CMS dashboard requires an authenticated Admin account.'}</p>
          <Link className="button-primary" to="/login">{vi ? 'Đi tới trang đăng nhập' : 'Go to Sign in'}</Link>
        </article>
      </section>
    )
  }

  if (!isAdmin) {
    return (
      <section className="inner-page">
        <Breadcrumb crumbs={[{ label: 'Home', to: '/' }, { label: 'Dashboard' }]} />
        <article className="panel">
          <h1>{vi ? 'Không có quyền truy cập' : 'Admin Access Required'}</h1>
          <p>
            {vi
              ? 'Tài khoản hiện tại chưa có quyền admin. Hãy cập nhật role = "admin" trong bảng public.profiles trên Supabase.'
              : 'Your account does not have admin privileges yet. Set role = "admin" in Supabase public.profiles to manage posts.'}
          </p>
        </article>
      </section>
    )
  }

  const currentTranslation = form.translations[editorLocale]

  return (
    <section className="dashboard-page inner-page">
      <Breadcrumb crumbs={[{ label: vi ? 'Trang chủ' : 'Home', to: '/' }, { label: 'Dashboard' }]} />

      <div className="section-head">
        <h1 className="page-title">{vi ? 'Quản trị DevBlog' : 'Writing & CMS Dashboard'}</h1>
        <button type="button" className="button-primary" onClick={startNewPost}>
          + {vi ? 'Viết bài mới' : 'New Post'}
        </button>
      </div>

      <div className="dashboard-tabs" role="tablist">
        {[
          { id: 'overview', label: vi ? 'Tổng quan' : 'Overview' },
          { id: 'posts', label: `${vi ? 'Bài viết' : 'Posts'} (${posts.length})` },
          { id: 'comments', label: `${vi ? 'Bình luận' : 'Comments'} (${comments.length})` },
          { id: 'messages', label: `${vi ? 'Liên hệ' : 'Messages'} (${messages.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`dashboard-tab-btn${activeTab === tab.id ? ' is-active' : ''}`}
            onClick={() => {
              setActiveTab(tab.id)
              if (tab.id !== 'posts') setEditing(false)
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? <p className="form-error">{error}</p> : null}
      {notice ? <p className="form-success">{notice}</p> : null}
      {loading && !stats ? <p className="muted-note">{vi ? 'Đang tải dữ liệu...' : 'Loading dashboard...'}</p> : null}

      {activeTab === 'overview' && stats ? (
        <div className="dashboard-kpi-grid">
          <article className="panel kpi-card">
            <span>{vi ? 'Tổng bài viết' : 'Total Posts'}</span>
            <strong>{stats.totalPosts}</strong>
            <small>{stats.publishedPosts} published / {stats.draftPosts} draft</small>
          </article>
          <article className="panel kpi-card">
            <span>{vi ? 'Tổng lượt xem' : 'Total Views'}</span>
            <strong>{stats.totalViews}</strong>
          </article>
          <article className="panel kpi-card">
            <span>{vi ? 'Lượt thích' : 'Total Likes'}</span>
            <strong>{stats.totalLikes}</strong>
          </article>
          <article className="panel kpi-card">
            <span>{vi ? 'Bình luận' : 'Comments'}</span>
            <strong>{stats.totalComments}</strong>
            <small>{stats.visibleComments} visible</small>
          </article>
          <article className="panel kpi-card">
            <span>{vi ? 'Tin nhắn mới' : 'Unread Messages'}</span>
            <strong>{stats.unreadMessages}</strong>
            <small>{stats.totalMessages} total</small>
          </article>
        </div>
      ) : null}

      {activeTab === 'posts' ? (
        editing ? (
          <article className="panel">
            <div className="section-head">
              <h2>{form.id ? (vi ? 'Chỉnh sửa bài viết' : 'Edit Post') : (vi ? 'Tạo bài viết mới' : 'Create New Post')}</h2>
              <button type="button" className="button-secondary" onClick={() => setEditing(false)}>
                {vi ? 'Quay lại danh sách' : 'Back to list'}
              </button>
            </div>

            <form className="stack-form" onSubmit={handleSavePost}>
              <div className="form-row-2">
                <label className="form-field">
                  <span>Slug (URL)</span>
                  <input
                    type="text"
                    required
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    value={form.slug}
                    onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                    placeholder="nodejs-supabase-architecture"
                  />
                </label>

                <label className="form-field">
                  <span>Source</span>
                  <select
                    value={form.source}
                    onChange={(e) => setForm((p) => ({ ...p, source: e.target.value }))}
                  >
                    <option value="posts">posts (/posts/:slug)</option>
                    <option value="dev-life">dev-life (/dev-life/:slug)</option>
                    <option value="blog">blog (/blog/:slug)</option>
                  </select>
                </label>
              </div>

              <div className="form-row-3">
                <label className="form-field">
                  <span>Category</span>
                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  />
                </label>

                <label className="form-field">
                  <span>Status</span>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="draft">draft</option>
                    <option value="published">published</option>
                    <option value="archived">archived</option>
                  </select>
                </label>

                <label className="form-field">
                  <span>Published Date</span>
                  <input
                    type="date"
                    value={form.publishedAt}
                    onChange={(e) => setForm((p) => ({ ...p, publishedAt: e.target.value }))}
                  />
                </label>
              </div>

              <label className="form-field">
                <span>Tags (comma separated)</span>
                <input
                  type="text"
                  value={form.tagsText}
                  onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
                  placeholder="backend, nodejs, supabase"
                />
              </label>

              <div className="form-field">
                <span>Cover Image URL (Unsplash — để trống sẽ tự chọn ngẫu nhiên)</span>
                <div className="cover-input-row">
                  <input
                    type="text"
                    value={form.coverImage}
                    onChange={(e) => setForm((p) => ({ ...p, coverImage: e.target.value }))}
                    placeholder="https://images.unsplash.com/..."
                  />
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={handleRandomUnsplashCover}
                    disabled={pickingCover}
                  >
                    {pickingCover ? 'Loading...' : 'Random Unsplash'}
                  </button>
                </div>
                {form.coverImage ? (
                  <img
                    className="cover-preview-thumb"
                    src={form.coverImage}
                    alt="Cover preview"
                    loading="lazy"
                  />
                ) : null}
              </div>

              <div className="editor-locale-bar">
                <div className="auth-tabs">
                  <button
                    type="button"
                    className={editorLocale === 'en' ? 'is-active' : ''}
                    onClick={() => setEditorLocale('en')}
                  >
                    English (EN)
                  </button>
                  <button
                    type="button"
                    className={editorLocale === 'vi' ? 'is-active' : ''}
                    onClick={() => setEditorLocale('vi')}
                  >
                    Tiếng Việt (VI)
                  </button>
                </div>

                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => setShowPreview((v) => !v)}
                >
                  {showPreview ? 'Edit Markdown' : 'Preview Markdown'}
                </button>
              </div>

              <label className="form-field">
                <span>Title ({editorLocale.toUpperCase()})</span>
                <input
                  type="text"
                  value={currentTranslation.title}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      translations: {
                        ...prev.translations,
                        [editorLocale]: {
                          ...prev.translations[editorLocale],
                          title: e.target.value,
                        },
                      },
                    }))
                  }
                  placeholder="Article title..."
                />
              </label>

              <label className="form-field">
                <span>Summary ({editorLocale.toUpperCase()})</span>
                <textarea
                  rows={2}
                  value={currentTranslation.summary}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      translations: {
                        ...prev.translations,
                        [editorLocale]: {
                          ...prev.translations[editorLocale],
                          summary: e.target.value,
                        },
                      },
                    }))
                  }
                  placeholder="Short summary..."
                />
              </label>

              {showPreview ? (
                <div className="post-content editor-preview">
                  <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                    {currentTranslation.content || '*Nothing to preview yet.*'}
                  </ReactMarkdown>
                </div>
              ) : (
                <label className="form-field">
                  <span>Content Markdown ({editorLocale.toUpperCase()})</span>
                  <textarea
                    rows={14}
                    className="markdown-textarea"
                    value={currentTranslation.content}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        translations: {
                          ...prev.translations,
                          [editorLocale]: {
                            ...prev.translations[editorLocale],
                            content: e.target.value,
                          },
                        },
                      }))
                    }
                    placeholder="# Heading..."
                  />
                </label>
              )}

              <div className="hero-actions">
                <button type="submit" className="button-primary" disabled={saving}>
                  {saving ? 'Saving...' : form.id ? 'Update Post' : 'Create Post'}
                </button>
                <button type="button" className="button-secondary" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </article>
        ) : (
          <div className="admin-list">
            {posts.map((item) => {
              const title = item.translations?.en?.title || item.translations?.vi?.title || item.slug
              const locales = Object.keys(item.translations || {}).join(', ').toUpperCase()
              return (
                <article key={item.id} className="panel admin-row">
                  <div>
                    <div className="admin-row-badges">
                      <span className={`status-pill status-${item.status}`}>{item.status}</span>
                      <span className="status-pill">{item.source}</span>
                      <span className="status-pill">{locales || '—'}</span>
                    </div>
                    <h3>{title}</h3>
                    <p className="muted-note">
                      /{item.source}/{item.slug} • {item.viewCount} views • {item.likeCount} likes
                    </p>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => startEditPost(item.id)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button-danger"
                      onClick={() => handleDeletePost(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )
      ) : null}

      {activeTab === 'comments' ? (
        <div className="admin-list">
          {comments.length === 0 ? (
            <article className="panel"><p>No comments yet.</p></article>
          ) : (
            comments.map((c) => (
              <article key={c.id} className="panel admin-row">
                <div>
                  <div className="admin-row-badges">
                    <span className={`status-pill status-${c.status}`}>{c.status}</span>
                    <span className="status-pill">{c.postSlug}</span>
                  </div>
                  <strong>{c.authorName}</strong>
                  <p>{c.body}</p>
                </div>
                <div className="admin-row-actions">
                  {c.status !== 'visible' ? (
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => handleModerateComment(c.id, 'visible')}
                    >
                      Show
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => handleModerateComment(c.id, 'hidden')}
                    >
                      Hide
                    </button>
                  )}
                  <button
                    type="button"
                    className="button-danger"
                    onClick={() => handleDeleteComment(c.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      ) : null}

      {activeTab === 'messages' ? (
        <div className="admin-list">
          {messages.length === 0 ? (
            <article className="panel"><p>No contact messages yet.</p></article>
          ) : (
            messages.map((msg) => (
              <article key={msg.id} className="panel admin-row">
                <div>
                  <div className="admin-row-badges">
                    <span className={`status-pill status-${msg.status}`}>{msg.status}</span>
                    <span className="muted-note">
                      {new Date(msg.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h3>{msg.subject || '(No subject)'}</h3>
                  <p className="muted-note">
                    From: <strong>{msg.name}</strong> ({msg.email})
                  </p>
                  <p>{msg.message}</p>
                </div>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => handleMessageStatus(msg.id, 'read')}
                  >
                    Mark Read
                  </button>
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => handleMessageStatus(msg.id, 'replied')}
                  >
                    Replied
                  </button>
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => handleMessageStatus(msg.id, 'archived')}
                  >
                    Archive
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      ) : null}
    </section>
  )
}
