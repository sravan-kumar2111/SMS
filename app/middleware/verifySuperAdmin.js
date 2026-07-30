const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  let authHeader;
  try {
    authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        status: false,
        message: "Missing Authorization header",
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

    if (decoded.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        status: false,
        message: "Access denied. Super Admin privileges required.",
      });
    }

    req.superAdmin = decoded;
    next();
  } catch (error) {
    console.error("Verify Super Admin Error:", error.message);
    console.error("Token preview:", authHeader?.split(/\s+/)?.[1]?.substring(0, 20) + "...");
    return res.status(401).json({
      status: false,
      message: error.name === "TokenExpiredError"
        ? "Session expired. Please login again."
        : "Invalid token",
    });
  }
};
