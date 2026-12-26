export function notFound(req, res, next) {
  const error = new Error(`Not found: ${req.originalUrl}`)
  error.status = 404
  next(error)
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error)

  if (error.name === 'CastError') {
    return res.status(400).json({
      code: 'INVALID_ID',
      message: 'Invalid resource identifier.',
    })
  }

  if (error.name === 'ValidationError') {
    const firstMessage = Object.values(error.errors || {})[0]?.message || 'Validation failed.'
    return res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: firstMessage,
    })
  }

  if (error.code === 11000) {
    return res.status(409).json({
      code: 'DUPLICATE_RESOURCE',
      message: 'A record with this value already exists.',
    })
  }

  const status = error.status || 500
  if (status >= 500) {
    console.error('[SprintSignal API Error]', error)
  }

  res.status(status).json({
    code: error.code || (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
    message: status === 500 ? 'Something went wrong on the server.' : error.message,
  })
}
