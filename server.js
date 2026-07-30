

// ===============================
// 🚀 ENTERPRISE SERVER ENTRY
// ===============================

const express = require("express");
const cors = require("cors");
require("dotenv").config();

// Core Layers
const rateLimiter = require("./core/rateLimiter");
const errorHandler = require("./core/errorHandler");

// Firebase
const { initializeFirebase } = require("./firebase/firebase");

// DB Bootstrapping
const { loadMasterDB } = require("./config/dbLoader");
const seedMasterRBAC = require("./app/seeders/seedMasterRBAC");

// Cron Jobs
const { startSubscriptionCron } = require("./app/cron/subscriptionCron");

// Routes
const organizationRoutes = require("./app/routes/organization.routes");
const tenantRoutes = require("./app/routes/tenant.routes");
const publicRoutes = require("./app/routes/public.routes");

const app = express();

// ===============================
// 🔐 Global Crash Protection
// ===============================
process.on("uncaughtException", (err) => {
  console.error("UNCAUGHT EXCEPTION:", err);
});

process.on("unhandledRejection", (err) => {
  console.error("UNHANDLED REJECTION:", err);
});

// ===============================
// 🌐 Middlewares
// ===============================
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ status: false, message: "Invalid JSON in request body" });
  }
  next();
});
app.use(express.urlencoded({ extended: true }));



// Enterprise Rate Limiting
app.use(rateLimiter);


// ===============================
// 📌 Routes
// ===============================
app.use("/organization", organizationRoutes);
app.use("/tenant", tenantRoutes);
app.use("/public", publicRoutes);

app.get("/", (req, res) => {
  res.json({
    status: true,
    message: "🚀 Fyndo Enterprise Multi-Tenant API Running",
  });
});

// ===============================
// ❌ Global Error Handler
// ===============================
app.use(errorHandler);

// ===============================
// 🏗 Enterprise Bootstrap
// ===============================
async function bootstrap() {
  try {
    console.log("🔄 Initializing Fyndo Enterprise Server...");

    await loadMasterDB();
    await seedMasterRBAC();

    try {
      initializeFirebase();
    } catch (firebaseErr) {
      console.warn("⚠️ Firebase init failed (push notifications disabled):", firebaseErr.message);
    }

    startSubscriptionCron();

    const PORT = process.env.PORT || 6000;

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log("🏢 Enterprise Multi-Tenant Mode Enabled");
    });

  } catch (err) {
    console.error("❌ Server startup failed:", err);
    process.exit(1);
  }
}

bootstrap();