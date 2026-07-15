const logger = require("./logger")("async-handler");

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((err) => {
      logger.error({ err, route: req.originalUrl }, "Async handler error");
      next(err);
    });
  };
}

module.exports = asyncHandler;
