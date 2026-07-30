// const jwt = require("jsonwebtoken");
 
// module.exports = (req, res, next) => {
//   try {
//     const authHeader = req.headers["authorization"];
//     if (!authHeader) {
//       return res.status(401).json({ message: "Missing Authorization header" });
//     }
 
//     const token = authHeader.startsWith("Bearer ")
//       ? authHeader.split(" ")[1]
//       : authHeader;
 
//     if (!token) {
//       return res.status(401).json({ message: "Invalid Authorization header" });
//     }
 
//     const decoded = jwt.verify(token, process.env.JWT_SECRET || "FYNDO");
//     req.user = decoded;
 
//     next();
//   } catch (err) {
//     console.error("JWT auth error:", err);
//     return res.status(403).json({ message: "Invalid or expired token" });
//   }
// };
 
  const jwt = require("jsonwebtoken");
const redisClient = require("../../config/redis");

module.exports = async (req, res, next) => {
  if (req.user) {
    return next();
  }

  let authHeader;
  try {
    authHeader = req.headers["authorization"];

    if (!authHeader) {
      return res.status(401).json({
        status: false,
        message: "Missing Authorization header"
      });
    }

    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        status: false,
        message: "Invalid token format"
      });
    }

    const parts = authHeader.split(/\s+/);
    if (parts.length < 2 || !parts[1]) {
      return res.status(401).json({
        status: false,
        message: "Invalid Authorization header format",
      });
    }
    const token = parts[1].trim();

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    if (process.env.REDIS_URL) {
      const cacheKey = `tenant_ctx:${decoded.organization_id}:${decoded.id}`;
      const ctx = await redisClient.get(cacheKey);
      if (!ctx) {
        return res.status(401).json({
          status: false,
          message: "Session expired. Please login again."
        });
      }
    }

    next();

  } catch (error) {
    console.error("Auth middleware error:", error.message);
    console.error("Token (first 20 chars):", authHeader?.split(" ")[1]?.substring(0, 20) + "...");
    console.error("JWT_SECRET:", process.env.JWT_SECRET);
    return res.status(401).json({
      status: false,
      message: error.name === "TokenExpiredError" ? "Session expired. Please login again." : "Invalid token"
    });
  }
};