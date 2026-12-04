import { useState } from 'react'
import { Breadcrumb } from '../components/Breadcrumb'
import { useLanguage } from '../context/LanguageContext'
import { isVietnamese } from '../utils/locale'
import { isApiProvider } from '../../infra/postRepositoryFactory'
import { submitContactMessage } from '../../infra/api/interactionApi'

export function ContactPage() {
  const { language } = useLanguage()
  const vi = isVietnamese(language)
  const contactEmail = import.meta.env.VITE_CONTACT_EMAIL || 'hello@devblog.local'
  const githubUrl = import.meta.env.VITE_CONTACT_GITHUB || 'https://github.com/'
  const linkedinUrl = import.meta.env.VITE_CONTACT_LINKEDIN || 'https://www.linkedin.com/'

  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setFeedback({ type: '', text: '' })

    try {
      await submitContactMessage(form)
      setForm({ name: '', email: '', subject: '', message: '' })
      setFeedback({
        type: 'success',
        text: vi
          ? 'Tin nhắn của bạn đã được gửi thành công!'
          : 'Your message has been sent successfully!',
      })
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.message,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="inner-page">
      <Breadcrumb crumbs={[
        { label: vi ? 'Trang chủ' : 'Home', to: '/' },
        { label: vi ? 'Liên hệ' : 'Contact' },
      ]} />
      <div className="editorial-header">
        <p className="eyebrow">Let&apos;s Connect</p>
        <h1 className="page-title">{vi ? 'Liên hệ' : 'Contact Me'}</h1>
        <p className="page-intro">
          {vi
            ? 'Nếu bạn muốn trao đổi về kỹ thuật phần mềm, hợp tác hoặc viết bài kỹ thuật, hãy liên hệ với mình.'
            : 'If you want to discuss software engineering, collaboration opportunities, or technical writing, feel free to reach out.'}
        </p>
      </div>

      <div className="dashboard-grid">
        <article className="panel">
          <h2>Email</h2>
          <ul className="dashboard-list">
            <li>
              <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
              <span>Primary</span>
            </li>
          </ul>
        </article>

        <article className="panel">
          <h2>Social</h2>
          <ul className="dashboard-list">
            <li>
              <a href={githubUrl} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <span>Code</span>
            </li>
            <li>
              <a href={linkedinUrl} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
              <span>Career</span>
            </li>
          </ul>
        </article>
      </div>

      {isApiProvider ? (
        <article className="panel contact-form-panel">
          <h2>{vi ? 'Gửi tin nhắn trực tiếp' : 'Send a Direct Message'}</h2>
          <form className="stack-form" onSubmit={handleSubmit}>
            <div className="form-row-2">
              <label className="form-field">
                <span>{vi ? 'Họ tên' : 'Name'}</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder={vi ? 'Nguyễn Văn A' : 'Jane Doe'}
                />
              </label>

              <label className="form-field">
                <span>Email</span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="you@example.com"
                />
              </label>
            </div>

            <label className="form-field">
              <span>{vi ? 'Chủ đề' : 'Subject'}</span>
              <input
                type="text"
                value={form.subject}
                onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
                placeholder={vi ? 'Trao đổi về bài viết...' : 'Topic or inquiry...'}
              />
            </label>

            <label className="form-field">
              <span>{vi ? 'Nội dung' : 'Message'}</span>
              <textarea
                rows={4}
                required
                minLength={5}
                value={form.message}
                onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                placeholder={vi ? 'Nhập lời nhắn của bạn...' : 'Write your message here...'}
              />
            </label>

            {feedback.text ? (
              <p className={feedback.type === 'error' ? 'form-error' : 'form-success'}>
                {feedback.text}
              </p>
            ) : null}

            <button className="button-primary" type="submit" disabled={submitting}>
              {submitting
                ? vi
                  ? 'Đang gửi...'
                  : 'Sending...'
                : vi
                  ? 'Gửi tin nhắn'
                  : 'Send message'}
            </button>
          </form>
        </article>
      ) : null}
    </section>
  )
}
