const admin = require("firebase-admin");

let isInitialized = false;

const initializeFirebase = () => {
  if (isInitialized) return admin;

  try {
    if (!admin || typeof admin.cert !== "function") {
      throw new Error("firebase-admin module not available or invalid");
    }

    const serviceAccount = {
      type: process.env.FIREBASE_TYPE,
      project_id: process.env.FIREBASE_PROJECT_ID,
      private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
      private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      client_id: process.env.FIREBASE_CLIENT_ID,
      auth_uri: process.env.FIREBASE_AUTH_URI,
      token_uri: process.env.FIREBASE_TOKEN_URI,
      auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
      client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
      universe_domain: process.env.FIREBASE_UNIVERSE_DOMAIN,
    };

    admin.initializeApp({
      credential: admin.cert(serviceAccount),
    });

    isInitialized = true;
    console.log("✅ Firebase Admin initialized successfully");
    return admin;
  } catch (error) {
    console.error("❌ Firebase initialization failed:", error.message);
    throw error;
  }
};

const getFirebaseAdmin = () => {
  if (!isInitialized) {
    throw new Error("Firebase not initialized. Call initializeFirebase() first.");
  }
  return admin;
};

const isFirebaseReady = () => isInitialized;

module.exports = { initializeFirebase, getFirebaseAdmin, isFirebaseReady };
