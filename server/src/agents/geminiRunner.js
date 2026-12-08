import { getGeminiConfigStatus } from '../config/geminiClient.js'
import { AppError } from '../utils/AppError.js'

const TRANSIENT_STATUS_CODES = new Set([429, 503])
const TRANSIENT_ERROR_CODES = new Set(['ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN', 'GEMINI_TIMEOUT'])

export function isTransientGeminiError(err) {
  if (!err) return false
  if (TRANSIENT_STATUS_CODES.has(err.status) || TRANSIENT_STATUS_CODES.has(err.statusCode)) {
    return true
  }
  if (TRANSIENT_ERROR_CODES.has(err.code)) return true
  return /timeout|rate limit|temporarily unavailable/i.test(String(err.message || ''))
}

async function withTimeout(promise, timeoutMs) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(Object.assign(new Error(`Gemini request timed out after ${timeoutMs}ms`), { code: 'GEMINI_TIMEOUT' }))
        }, timeoutMs)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

function parseRetryAfterMs(err) {
  if (typeof err?.retryAfterMs === 'number' && err.retryAfterMs > 0) {
    return err.retryAfterMs
  }
  const match = String(err?.message || '').match(/retry in ([0-9.]+)s/i)
  if (match) {
    const sec = Number(match[1])
    if (Number.isFinite(sec) && sec > 0) return Math.round(sec * 1000)
  }
  return null
}

export async function generateStructuredJson({
  geminiClient,
  model = getGeminiConfigStatus().model,
  systemInstruction,
  prompt,
  schema,
  maxRetries = 2,
  timeoutMs = 15000,
  baseDelayMs = 600,
  maxTotalMs = 45000,
  onRetry = null,
}) {
  const startedAt = Date.now()
  let lastError
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await withTimeout(
        geminiClient.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
          },
        }),
        timeoutMs,
      )

      const rawText = typeof response?.text === 'string' ? response.text : ''
      let parsedJson
      try {
        parsedJson = JSON.parse(rawText)
        if (Array.isArray(parsedJson) && parsedJson.length === 1 && parsedJson[0] && typeof parsedJson[0] === 'object') {
          parsedJson = parsedJson[0]
        }
      } catch (parseErr) {
        throw new AppError('Agent returned malformed JSON output.', 502, 'INVALID_AGENT_OUTPUT', {
          cause: parseErr,
        })
      }

      const validated = schema.safeParse(parsedJson)
      if (!validated.success) {
        throw new AppError(
          `Agent output failed schema validation: ${validated.error.issues.map((i) => i.message).join('; ')}`,
          502,
          'INVALID_AGENT_OUTPUT',
        )
      }

      return validated.data
    } catch (err) {
      lastError = err
      const elapsed = Date.now() - startedAt
      const remainingBudget = maxTotalMs - elapsed
      if (attempt < maxRetries && isTransientGeminiError(err) && remainingBudget > 50) {
        const jitterFactor = 0.75 + Math.random() * 0.5
        const backoffMs = Math.round(baseDelayMs * 2 ** attempt * jitterFactor)
        const retryAfterMs = parseRetryAfterMs(err)
        const delayMs = Math.min(
          retryAfterMs !== null ? Math.max(backoffMs, retryAfterMs) : backoffMs,
          remainingBudget - 10,
        )
        if (typeof onRetry === 'function') {
          await onRetry({
            attempt: attempt + 1,
            status: err?.status || err?.statusCode || err?.code || 'TRANSIENT_ERROR',
            delayMs,
          })
        }
        await new Promise((r) => setTimeout(r, delayMs))
        continue
      }
      const status = err?.status || err?.statusCode
      if (status === 429) {
        const retryMatch = String(err?.message || '').match(/retry in ([0-9.]+s)/i)
        const retryHint = retryMatch ? ` Please retry in ${retryMatch[1]}.` : ''
        throw new AppError(
          `Gemini API rate limit reached.${retryHint}`,
          503,
          'GEMINI_RATE_LIMITED',
        )
      }
      if (status === 503) {
        throw new AppError(
          'Gemini AI service is temporarily unavailable due to high demand. Please try again shortly.',
          503,
          'GEMINI_UNAVAILABLE',
        )
      }
      throw err
    }
  }
  throw lastError
}
