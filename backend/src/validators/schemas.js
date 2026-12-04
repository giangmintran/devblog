import { z } from 'zod'

export const localeEnum = z.enum(['en', 'vi'])
export const sourceEnum = z.enum(['blog', 'posts', 'dev-life'])
export const postStatusEnum = z.enum(['draft', 'published', 'archived'])

export const postListQuerySchema = z.object({
  locale: localeEnum.optional().default('en'),
  source: sourceEnum.optional(),
  tag: z.string().trim().optional(),
  category: z.string().trim().optional(),
  search: z.string().trim().optional(),
})

const translationInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  summary: z.string().trim().max(500).optional().default(''),
  content: z.string().optional().default(''),
})

export const adminPostUpsertSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case'),
    translationKey: z.string().trim().min(2).max(200).optional(),
    source: sourceEnum.default('posts'),
    category: z.string().trim().min(1).max(100).default('software-engineering'),
    tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
    seriesId: z.string().trim().max(100).optional().default(''),
    status: postStatusEnum.default('draft'),
    coverImage: z.string().trim().max(1000).optional().default(''),
    canonicalUrl: z.string().trim().max(1000).optional().default(''),
    publishedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'publishedAt must be YYYY-MM-DD')
      .optional(),
    translations: z.object({
      en: translationInputSchema.optional(),
      vi: translationInputSchema.optional(),
    }),
  })
  .refine(
    (data) =>
      Boolean(data.translations.en?.title?.trim()) ||
      Boolean(data.translations.vi?.title?.trim()),
    {
      message: 'At least one translation (en or vi) with a title is required',
      path: ['translations'],
    },
  )

export const commentCreateSchema = z.object({
  body: z.string().trim().min(2, 'Comment is too short').max(2000),
  parentId: z.string().uuid().nullable().optional().default(null),
  authorName: z.string().trim().min(1).max(80).optional(),
})

export const commentModerateSchema = z.object({
  status: z.enum(['visible', 'hidden', 'flagged']),
})

export const contactCreateSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(160),
  subject: z.string().trim().max(200).optional().default(''),
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(4000),
})

export const contactUpdateSchema = z.object({
  status: z.enum(['new', 'read', 'replied', 'archived']),
})
