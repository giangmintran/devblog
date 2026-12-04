import { markdownPostRepository } from './content-markdown/markdownPostRepository'
import { apiPostRepository } from './content-api/apiPostRepository'

export const CONTENT_PROVIDER =
  String(import.meta.env.VITE_CONTENT_PROVIDER || 'markdown').toLowerCase() === 'api'
    ? 'api'
    : 'markdown'

export const isApiProvider = CONTENT_PROVIDER === 'api'

export const postRepository = isApiProvider ? apiPostRepository : markdownPostRepository
