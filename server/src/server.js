import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import express from 'express'
import cors from 'cors'
import { connectDatabase, isDatabaseConnected } from '../config/db.js'
import authRoutes from '../routes/authRoutes.js'
import boardRoutes from '../routes/boardRoutes.js'
import { errorHandler, notFound } from '../middleware/errorHandler.js'
import { ensureSeedData } from '../services/seedService.js'
import { getConfiguredAiEngine } from '../services/boardPulseService.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const port = process.env.PORT || 5000

const allowedOrigins = (process.env.CLIENT_ORIGIN || '*')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

app.use(
  cors({
    origin(origin, callback) {
      const isLocalDevOrigin =
        process.env.NODE_ENV !== 'production' &&
        typeof origin === 'string' &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)

      if (!origin || isLocalDevOrigin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true)
      }
      const err = new Error('CORS origin not allowed')
      err.status = 403
      return callback(err)
    },
    credentials: true,
  }),
)

app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'SprintSignal API',
    database: isDatabaseConnected() ? 'connected' : 'disconnected',
    aiEngine: getConfiguredAiEngine(),
    timestamp: new Date().toISOString(),
  })
})

if (process.env.SERVE_CLIENT !== 'true') {
  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      service: 'SprintSignal API',
      status: 'running',
      health: '/api/health',
    })
  })
}

app.use('/api/auth', authRoutes)
app.use('/api/boards', boardRoutes)

// Optional single-service production mode (e.g., Render Web Service serving Vite dist)
const clientDistDir = path.resolve(__dirname, '../../client/dist')
if (process.env.SERVE_CLIENT === 'true' && fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir))
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(path.join(clientDistDir, 'index.html'))
  })
}

app.use(notFound)
app.use(errorHandler)

async function start() {
  try {
    await connectDatabase()
    await ensureSeedData()
    app.listen(port, () => {
      const ai = getConfiguredAiEngine()
      console.log(`SprintSignal API listening on http://localhost:${port} (AI: ${ai.label})`)
    })
  } catch (err) {
    console.error('Failed to start SprintSignal API:', err.message)
    process.exit(1)
  }
}

start()
