import { pathToFileURL } from 'node:url'
import { createApp } from './app.js'
import { env } from './config/env.js'
import { closeMongo } from './config/mongodb.js'

export function createGracefulShutdown({
  server,
  closeMongoFn = closeMongo,
  timeoutMs = 10000,
  onExit = (code) => process.exit(code),
} = {}) {
  let shutdownPromise = null

  return function shutdown(signal = 'SIGTERM') {
    if (shutdownPromise) {
      return shutdownPromise
    }

    shutdownPromise = (async () => {
      let timer
      let exitCode = 0
      try {
        const timeoutPromise = new Promise((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`Graceful shutdown timed out after ${timeoutMs}ms (${signal})`))
          }, timeoutMs)
          if (typeof timer.unref === 'function') {
            timer.unref()
          }
        })

        const closeHttp = () =>
          new Promise((resolve, reject) => {
            if (!server || typeof server.close !== 'function') {
              resolve()
              return
            }
            server.close((err) => {
              if (err) reject(err)
              else resolve()
            })
          })

        await Promise.race([
          (async () => {
            await closeHttp()
            if (typeof closeMongoFn === 'function') {
              await closeMongoFn()
            }
          })(),
          timeoutPromise,
        ])
      } catch (err) {
        exitCode = 1
        console.error(`Graceful shutdown error (${signal}):`, err.message)
      } finally {
        clearTimeout(timer)
        onExit(exitCode)
      }
      return exitCode
    })()

    return shutdownPromise
  }
}

export function startServer() {
  const app = createApp()
  const server = app.listen(env.PORT, () => {
    console.log(
      `SmartBiz AI API running on http://localhost:${env.PORT}${env.API_PREFIX} (${env.NODE_ENV}, mode=${env.DATA_SOURCE_MODE})`,
    )
  })

  const shutdown = createGracefulShutdown({ server })
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
  return { app, server, shutdown }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  startServer()
}
