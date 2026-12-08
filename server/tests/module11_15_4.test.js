import assert from 'node:assert/strict'
import fs from 'node:fs'
import { describe, it } from 'node:test'
import { z } from 'zod'
import { generateStructuredJson } from '../src/agents/geminiRunner.js'

describe('Module 11.15.4: Timeout & Gemini 429/503 Mapping', () => {
  it('configures 90,000 ms timeout exclusively on runAgentQuery while keeping 6,000 ms default', () => {
    const dataServiceSrc = fs.readFileSync('src/services/dataService.js', 'utf8')
    const apiClientSrc = fs.readFileSync('src/utils/apiClient.js', 'utf8')
    assert.match(dataServiceSrc, /runAgentQuery[\s\S]*timeoutMs:\s*90000/)
    assert.match(apiClientSrc, /timeoutMs\s*=\s*6000/)
  })

  it('maps Gemini 429 and 503 errors to sanitized 503 AppErrors with retry hint', async () => {
    const client429 = {
      models: {
        async generateContent() {
          throw Object.assign(new Error('Quota exceeded. Please retry in 53.4s.'), { status: 429 })
        },
      },
    }
    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiClient: client429,
          systemInstruction: 'test',
          prompt: 'test',
          schema: z.object({ ok: z.boolean() }),
          maxRetries: 0,
        }),
      (err) => err.statusCode === 503 && err.code === 'GEMINI_RATE_LIMITED' && err.message.includes('53.4s'),
    )

    const client503 = {
      models: {
        async generateContent() {
          throw Object.assign(new Error('High demand'), { status: 503 })
        },
      },
    }
    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiClient: client503,
          systemInstruction: 'test',
          prompt: 'test',
          schema: z.object({ ok: z.boolean() }),
          maxRetries: 0,
        }),
      (err) => err.statusCode === 503 && err.code === 'GEMINI_UNAVAILABLE',
    )
  })
})
