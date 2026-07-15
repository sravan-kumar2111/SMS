const pino = require("pino");

const isDev = process.env.NODE_ENV !== "production";

const transport = {
  target: "pino/file",
  options: { destination: 1 },
};

const rootLogger = pino({
  level: isDev ? "debug" : "info",
  transport,
  redact: {
    paths: ["req.headers.authorization", "req.headers.cookie", "JWT_SECRET"],
    censor: "[REDACTED]",
  },
  serializers: {
    req: (req) => ({
      method: req.method,
      url: req.url,
      query: req.query,
      params: req.params,
    }),
    res: (res) => ({
      statusCode: res.statusCode,
    }),
    err: pino.stdSerializers.err,
  },
});

module.exports = (name) => rootLogger.child({ name });
