import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="inner-page">
      <p className="eyebrow">Error 404</p>
      <h1 className="page-title">Page not found.</h1>
      <p className="page-intro">The page you requested does not exist or may have been moved.</p>
      <div className="hero-actions">
        <Link className="small-link" to="/">
          Back home ↗
        </Link>
      </div>
    </section>
  )
}
