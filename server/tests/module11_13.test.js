import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createGracefulShutdown } from '../src/server.js'
import { closeMongo } from '../src/config/mongodb.js'

describe('Module 11.13: Graceful Shutdown Implementation', () => {
  it('handles SIGTERM cleanly, closes HTTP server and MongoDB once, and exits with 0', async () => {
    let httpClosed = 0
    let mongoClosed = 0
    const exitCodes = []

    const mockServer = {
      close(cb) {
        httpClosed += 1
        cb()
      },
    }

    const shutdown = createGracefulShutdown({
      server: mockServer,
      closeMongoFn: async () => {
        mongoClosed += 1
      },
      onExit: (code) => exitCodes.push(code),
    })

    const code = await shutdown('SIGTERM')
    assert.equal(code, 0)
    assert.equal(httpClosed, 1)
    assert.equal(mongoClosed, 1)
    assert.deepEqual(exitCodes, [0])
  })

  it('handles SIGINT and ignores duplicate shutdown signals', async () => {
    let httpClosed = 0
    let mongoClosed = 0
    const exitCodes = []

    const mockServer = {
      close(cb) {
        httpClosed += 1
        setTimeout(cb, 15)
      },
    }

    const shutdown = createGracefulShutdown({
      server: mockServer,
      closeMongoFn: async () => {
        mongoClosed += 1
      },
      onExit: (code) => exitCodes.push(code),
    })

    const [c1, c2] = await Promise.all([shutdown('SIGINT'), shutdown('SIGTERM')])
    assert.equal(c1, 0)
    assert.equal(c2, 0)
    assert.equal(httpClosed, 1)
    assert.equal(mongoClosed, 1)
    assert.deepEqual(exitCodes, [0])
  })

  it('exits with 1 on shutdown timeout or error without hanging', async () => {
    const exitCodesTimeout = []
    const hangingServer = {
      close() {
        // never calls cb
      },
    }

    const timeoutShutdown = createGracefulShutdown({
      server: hangingServer,
      closeMongoFn: async () => {},
      timeoutMs: 25,
      onExit: (code) => exitCodesTimeout.push(code),
    })

    const code1 = await timeoutShutdown('SIGTERM')
    assert.equal(code1, 1)
    assert.deepEqual(exitCodesTimeout, [1])

    const exitCodesErr = []
    const errShutdown = createGracefulShutdown({
      server: { close: (cb) => cb() },
      closeMongoFn: async () => {
        throw new Error('Mongo close failed')
      },
      onExit: (code) => exitCodesErr.push(code),
    })

    const code2 = await errShutdown('SIGTERM')
    assert.equal(code2, 1)
    assert.deepEqual(exitCodesErr, [1])
  })

  it('works cleanly in temporary_demo mode when MongoDB was never connected', async () => {
    const exitCodes = []
    const shutdown = createGracefulShutdown({
      server: { close: (cb) => cb() },
      closeMongoFn: closeMongo,
      onExit: (code) => exitCodes.push(code),
    })

    const code = await shutdown('SIGTERM')
    assert.equal(code, 0)
    assert.deepEqual(exitCodes, [0])
  })
})
