import test from 'node:test'
import assert from 'node:assert/strict'
import { getRandomUnsplashCover } from '../src/services/unsplashService.js'

test('getRandomUnsplashCover returns valid Unsplash photo URL for tech and dev-life', () => {
  const techUrl = getRandomUnsplashCover({ source: 'posts' })
  assert.match(techUrl, /^https:\/\/images\.unsplash\.com\/photo-/)

  const devLifeUrl = getRandomUnsplashCover({ source: 'dev-life' })
  assert.match(devLifeUrl, /^https:\/\/images\.unsplash\.com\/photo-/)
})

test('getRandomUnsplashCover avoids excludeUrl when alternatives exist', () => {
  const first = getRandomUnsplashCover({ source: 'dev-life' })
  const second = getRandomUnsplashCover({ source: 'dev-life', excludeUrl: first })
  assert.notEqual(second, first)
})
