import mongoose from 'mongoose'

let dbConnected = false

export function isDatabaseConnected() {
  return dbConnected && mongoose.connection.readyState === 1
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sprintsignal'

  mongoose.connection.on('connected', () => {
    dbConnected = true
  })

  mongoose.connection.on('disconnected', () => {
    dbConnected = false
  })

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  })
  dbConnected = true
  console.log(`MongoDB connected (${mongoose.connection.name})`)
}
