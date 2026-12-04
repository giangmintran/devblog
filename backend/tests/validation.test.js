import test from 'node:test'
import assert from 'node:assert/strict'
import {
  adminPostUpsertSchema,
  commentCreateSchema,
  contactCreateSchema,
} from '../src/validators/schemas.js'

test('adminPostUpsertSchema validates slug and requires at least one translation', () => {
  const valid = adminPostUpsertSchema.safeParse({
    slug: 'clean-architecture-nodejs',
    source: 'posts',
    category: 'backend',
    tags: ['nodejs', 'architecture'],
    status: 'published',
    translations: {
      en: { title: 'Clean Architecture', summary: 'Overview', content: '# Hello' },
    },
  })
  assert.equal(valid.success, true)

  const invalidSlug = adminPostUpsertSchema.safeParse({
    slug: 'Invalid Slug!',
    translations: { en: { title: 'Test' } },
  })
  assert.equal(invalidSlug.success, false)

  const missingTranslation = adminPostUpsertSchema.safeParse({
    slug: 'valid-slug',
    translations: {},
  })
  assert.equal(missingTranslation.success, false)
})

test('commentCreateSchema validates comment body length and optional parentId', () => {
  assert.equal(commentCreateSchema.safeParse({ body: 'Great post!' }).success, true)
  assert.equal(commentCreateSchema.safeParse({ body: 'a' }).success, false)
  assert.equal(
    commentCreateSchema.safeParse({ body: 'Valid', parentId: 'not-a-uuid' }).success,
    false,
  )
})

test('contactCreateSchema validates email and message', () => {
  assert.equal(
    contactCreateSchema.safeParse({
      name: 'Minh Giang',
      email: 'giang@example.com',
      subject: 'Hello',
      message: 'Let us collaborate on an article.',
    }).success,
    true,
  )

  assert.equal(
    contactCreateSchema.safeParse({
      name: 'A',
      email: 'invalid-email',
      message: 'hi',
    }).success,
    false,
  )
})
