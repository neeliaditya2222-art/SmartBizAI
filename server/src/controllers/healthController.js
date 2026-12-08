import { env } from '../config/env.js'
import { sendSuccess } from '../utils/apiResponse.js'

export function getHealth(_req, res) {
  return sendSuccess(
    res,
    {
      status: 'ok',
      service: 'smartbizai-api',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
      dataSourceMode: env.DATA_SOURCE_MODE,
    },
    { version: 'v1' },
  )
}
