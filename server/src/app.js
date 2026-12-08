import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFoundHandler } from './middleware/notFound.js'
import v1Routes from './routes/index.js'

export function createApp() {
  const app = express()

  // Security headers
  app.use(helmet())

  // CORS configuration
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false,
    }),
  )

  // Request logging
  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'))
  }

  // Body parsing
  app.use(express.json({ limit: '1mb' }))

  // API v1 routes
  app.use(env.API_PREFIX, v1Routes)

  // 404 & centralized error handling
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
