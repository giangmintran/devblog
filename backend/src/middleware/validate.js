import { AppError } from './errorHandler.js'

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) {
      return next(
        new AppError(400, 'Invalid request payload', parsed.error.flatten().fieldErrors),
      )
    }
    req.validatedBody = parsed.data
    return next()
  }
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.query)
    if (!parsed.success) {
      return next(
        new AppError(400, 'Invalid query parameters', parsed.error.flatten().fieldErrors),
      )
    }
    req.validatedQuery = parsed.data
    return next()
  }
}
