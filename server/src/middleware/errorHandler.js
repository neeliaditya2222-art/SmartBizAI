import { ZodError } from 'zod'
import { sendError } from '../utils/apiResponse.js'
import { env } from '../config/env.js'

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      details: err.flatten().fieldErrors,
    })
  }

  if (err?.isOperational) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    })
  }

  if (env.NODE_ENV !== 'test') {
    console.error(`[UnhandledError] ${req.method} ${req.originalUrl}:`, err?.message || err)
  }

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected server error occurred.',
  })
}
