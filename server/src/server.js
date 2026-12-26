import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { connectDatabase } from '../config/db.js'
import boardRoutes from '../routes/boardRoutes.js'
import { errorHandler, notFound } from '../middleware/errorHandler.js'

const app = express()
const port = process.env.PORT || 5000

app.use(cors())
app.use(express.json())
app.use('/api/boards', boardRoutes)
app.use(notFound)
app.use(errorHandler)

async function start() {
  await connectDatabase()
  app.listen(port, () => {
    console.log(`SprintSignal API listening on port ${port}`)
  })
}

start()
