import { env } from '../config/env.js'

export function sendSuccess(res, data, meta = {}, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      dataMode: env.DATA_SOURCE_MODE,
      ...meta,
    },
  })
}

export function sendError(res, { message, code = 'INTERNAL_ERROR', statusCode = 500, details = null }) {
  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  })
}
