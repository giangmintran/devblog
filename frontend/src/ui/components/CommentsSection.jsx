import { useEffect, useMemo, useState } from 'react'
import {
  createPostComment,
  deletePostComment,
  fetchPostComments,
} from '../../infra/api/interactionApi'
import { useAuth } from '../context/AuthContext'
import { isVietnamese } from '../utils/locale'

export function CommentsSection({ slug, language, onCountChange }) {
  const vi = isVietnamese(language)
  const { user, profile, isAdmin } = useAuth()
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [body, setBody] = useState('')
  const [authorName, setAuthorName] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true

    async function loadComments() {
      setLoading(true)
      setError('')
      try {
        const list = await fetchPostComments(slug)
        if (!active) return
        setComments(list)
        onCountChange?.(list.length)
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadComments()
    return () => {
      active = false
    }
  }, [slug, onCountChange])

  const repliesByParent = useMemo(() => {
    const map = new Map()
    for (const item of comments) {
      const key = item.parentId || 'root'
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(item)
    }
    return map
  }, [comments])

  async function handleSubmit(event) {
    event.preventDefault()
    if (!body.trim()) return

    setSubmitting(true)
    setError('')
    try {
      const created = await createPostComment(slug, {
        body: body.trim(),
        parentId: replyTo?.id || null,
        ...(!user ? { authorName: authorName.trim() } : {}),
      })
      const next = [...comments, created]
      setComments(next)
      onCountChange?.(next.length)
      setBody('')
      setReplyTo(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(commentId) {
    try {
      await deletePostComment(commentId)
      const next = comments.filter((c) => c.id !== commentId && c.parentId !== commentId)
      setComments(next)
      onCountChange?.(next.length)
    } catch (err) {
      setError(err.message)
    }
  }

  function renderComment(comment, depth = 0) {
    const children = repliesByParent.get(comment.id) || []
    const canDelete = Boolean(isAdmin || (user && comment.userId === user.id))

    return (
      <div
        key={comment.id}
        className={`comment-item${depth > 0 ? ' comment-reply' : ''}`}
      >
        <div className="comment-header">
          <strong>{comment.authorName}</strong>
          <span className="comment-date">
            {new Date(comment.createdAt).toLocaleString(vi ? 'vi-VN' : 'en-US')}
          </span>
        </div>
        <p className="comment-body">{comment.body}</p>
        <div className="comment-actions">
          {depth === 0 ? (
            <button
              type="button"
              className="comment-action-btn"
              onClick={() => setReplyTo(comment)}
            >
              {vi ? 'Trả lời' : 'Reply'}
            </button>
          ) : null}
          {canDelete ? (
            <button
              type="button"
              className="comment-action-btn comment-delete-btn"
              onClick={() => handleDelete(comment.id)}
            >
              {vi ? 'Xoá' : 'Delete'}
            </button>
          ) : null}
        </div>
        {children.length > 0 ? (
          <div className="comment-children">
            {children.map((child) => renderComment(child, depth + 1))}
          </div>
        ) : null}
      </div>
    )
  }

  const rootComments = repliesByParent.get('root') || []

  return (
    <section className="comments-section" aria-label={vi ? 'Bình luận' : 'Comments'}>
      <h2>
        {vi ? 'Bình luận' : 'Comments'} ({comments.length})
      </h2>

      <form className="comment-form" onSubmit={handleSubmit}>
        {replyTo ? (
          <div className="comment-replying-banner">
            <span>
              {vi ? `Đang trả lời ${replyTo.authorName}` : `Replying to ${replyTo.authorName}`}
            </span>
            <button type="button" onClick={() => setReplyTo(null)}>
              {vi ? 'Huỷ' : 'Cancel'}
            </button>
          </div>
        ) : null}

        {!user ? (
          <label className="form-field">
            <span>{vi ? 'Tên của bạn' : 'Your name'}</span>
            <input
              type="text"
              required
              maxLength={80}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder={vi ? 'Nhập tên hiển thị...' : 'Enter your display name...'}
            />
          </label>
        ) : (
          <p className="comment-signed-in">
            {vi ? 'Bình luận với tên' : 'Commenting as'}{' '}
            <strong>{profile?.displayName || user.email}</strong>
          </p>
        )}

        <label className="form-field">
          <span>{vi ? 'Nội dung bình luận' : 'Comment'}</span>
          <textarea
            rows={3}
            required
            minLength={2}
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              vi ? 'Chia sẻ suy nghĩ của bạn về bài viết...' : 'Share your thoughts on this post...'
            }
          />
        </label>

        {error ? <p className="form-error">{error}</p> : null}

        <button className="button-primary" type="submit" disabled={submitting}>
          {submitting
            ? vi
              ? 'Đang gửi...'
              : 'Posting...'
            : vi
              ? 'Gửi bình luận'
              : 'Post comment'}
        </button>
      </form>

      {loading ? (
        <p className="muted-note">{vi ? 'Đang tải bình luận...' : 'Loading comments...'}</p>
      ) : rootComments.length > 0 ? (
        <div className="comment-list">
          {rootComments.map((item) => renderComment(item, 0))}
        </div>
      ) : (
        <p className="muted-note">
          {vi ? 'Chưa có bình luận nào. Hãy là người đầu tiên!' : 'No comments yet. Start the discussion!'}
        </p>
      )}
    </section>
  )
}
