export function notFound(req, res, next) {
  const error = new Error(`Not found: ${req.originalUrl}`)
  error.status = 404
  next(error)
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  const status = error.status || 500
  res.status(status).json({
    message: status === 500 ? 'Something went wrong on the server' : error.message,
  })
}