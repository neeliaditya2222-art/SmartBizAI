import { GoogleGenAI } from '@google/genai'
import { AppError } from '../utils/AppError.js'

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

/**
 * Returns non-sensitive configuration status for Gemini API.
 * Never exposes or logs the raw API key.
 */
export function getGeminiConfigStatus(envSource = process.env) {
  const apiKey = typeof envSource.GEMINI_API_KEY === 'string' ? envSource.GEMINI_API_KEY.trim() : ''
  const model =
    typeof envSource.GEMINI_MODEL === 'string' && envSource.GEMINI_MODEL.trim()
      ? envSource.GEMINI_MODEL.trim()
      : DEFAULT_GEMINI_MODEL

  return {
    configured: apiKey.length > 0,
    model,
    dataSourceMode: envSource.DATA_SOURCE_MODE || 'temporary_demo',
  }
}

/**
 * Creates an authenticated GoogleGenAI client using GEMINI_API_KEY from server environment.
 * Throws an AppError(503) if GEMINI_API_KEY is missing.
 */
export function createGeminiClient(envSource = process.env) {
  const apiKey = typeof envSource.GEMINI_API_KEY === 'string' ? envSource.GEMINI_API_KEY.trim() : ''
  if (!apiKey) {
    throw new AppError(
      'Gemini API is not configured. Set GEMINI_API_KEY in server/.env.',
      503,
      'GEMINI_NOT_CONFIGURED',
    )
  }

  return new GoogleGenAI({ apiKey })
}
