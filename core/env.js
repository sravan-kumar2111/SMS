const logger = require("./logger")("env");

const REQUIRED_VARS = [
  "MASTER_DB",
  "DB_USER",
  "DB_PASS",
  "DB_HOST",
  "DB_PORT",
  "JWT_SECRET",
];

const OPTIONAL_VARS = {
  PORT: { default: 6000, type: "number" },
  REDIS_URL: { default: null, type: "string" },
  NODE_ENV: { default: "development", type: "string" },
  RATE_LIMIT_WINDOW_MS: { default: 60000, type: "number" },
  RATE_LIMIT_MAX: { default: 100, type: "number" },
  CORS_ORIGIN: { default: "*", type: "string" },
};

function validate() {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    logger.fatal({ missing }, "Missing required environment variables");
    process.exit(1);
  }
}

function getConfig() {
  validate();

  const config = {};
  for (const key of REQUIRED_VARS) {
    config[key] = process.env[key];
  }
  for (const [key, opts] of Object.entries(OPTIONAL_VARS)) {
    const val = process.env[key] ?? opts.default;
    config[key] = opts.type === "number" ? Number(val) : val;
  }
  return config;
}

module.exports = { validate, getConfig };
