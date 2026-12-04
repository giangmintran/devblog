import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { SiteLayout } from './ui/components/SiteLayout'
import { HomePage } from './ui/pages/HomePage'

const BlogPage = lazy(() => import('./ui/pages/BlogPage').then((m) => ({ default: m.BlogPage })))
const ContactPage = lazy(() =>
  import('./ui/pages/ContactPage').then((m) => ({ default: m.ContactPage })),
)
const DevLifePage = lazy(() =>
  import('./ui/pages/DevLifePage').then((m) => ({ default: m.DevLifePage })),
)
const PostPage = lazy(() => import('./ui/pages/PostPage').then((m) => ({ default: m.PostPage })))
const TagPage = lazy(() => import('./ui/pages/TagPage').then((m) => ({ default: m.TagPage })))
const LoginPage = lazy(() => import('./ui/pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const BookmarksPage = lazy(() =>
  import('./ui/pages/BookmarksPage').then((m) => ({ default: m.BookmarksPage })),
)
const DashboardPage = lazy(() =>
  import('./ui/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const NotFoundPage = lazy(() =>
  import('./ui/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)

function RouteFallback() {
  return (
    <section className="inner-page" aria-busy="true">
      <p className="muted-note">Loading…</p>
    </section>
  )
}

function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<SiteLayout />}>
          <Route index element={<HomePage />} />
          <Route path="blog" element={<BlogPage />} />
          <Route path="blog/:slug" element={<PostPage />} />
          <Route path="posts/:slug" element={<PostPage />} />
          <Route path="dev-life/:slug" element={<PostPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="dev-life" element={<DevLifePage />} />
          <Route path="tags/:tag" element={<TagPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="bookmarks" element={<BookmarksPage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

export default App
