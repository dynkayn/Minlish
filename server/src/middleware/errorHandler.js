export function errorHandler(err, req, res, _next) {
  console.error(err);
  const status = err.status || 500;
  const message = err.message || "Server error";
  res.status(status).json({
    error: {
      code: err.code || "INTERNAL_ERROR",
      message,
      details: process.env.NODE_ENV === "development" ? err.stack : undefined,
    },
  });
}
