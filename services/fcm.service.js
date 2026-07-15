const { isFirebaseReady } = require("../firebase/firebase");
const { getMessaging } = require("firebase-admin/messaging");

async function sendToToken(token, notification, data = {}) {
  if (!isFirebaseReady()) {
    console.warn("FCM skipped: Firebase not initialized");
    return { success: false, error: "Firebase not initialized" };
  }

  try {
    const messaging = getMessaging();
    const message = { token, notification, data };
    const messageId = await messaging.send(message);
    return { success: true, messageId };
  } catch (error) {
    console.error(`FCM sendToToken failed: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function sendToMultipleTokens(tokens, notification, data = {}) {
  if (!isFirebaseReady()) {
    console.warn("FCM skipped: Firebase not initialized");
    return { success: false, successCount: 0, failureCount: tokens?.length || 0, error: "Firebase not initialized" };
  }

  if (!tokens || tokens.length === 0) {
    return { success: false, successCount: 0, failureCount: 0, message: "No tokens provided" };
  }

  try {
    const messaging = getMessaging();
    const message = { tokens, notification, data };
    const response = await messaging.sendEachForMulticast(message);

    const failures = [];
    if (response.failureCount > 0) {
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          failures.push({ token: tokens[idx], error: resp.error?.message || "Unknown error" });
        }
      });
    }

    return {
      success: true,
      successCount: response.successCount,
      failureCount: response.failureCount,
      failures,
    };
  } catch (error) {
    console.error(`FCM sendToMultipleTokens failed: ${error.message}`);
    return { success: false, successCount: 0, failureCount: tokens.length, error: error.message };
  }
}

async function sendToTopic(topic, notification, data = {}) {
  if (!isFirebaseReady()) {
    console.warn("FCM skipped: Firebase not initialized");
    return { success: false, error: "Firebase not initialized" };
  }

  try {
    const messaging = getMessaging();
    const message = { topic, notification, data };
    const messageId = await messaging.send(message);
    return { success: true, messageId };
  } catch (error) {
    console.error(`FCM sendToTopic failed: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function subscribeToTopic(tokens, topic) {
  if (!isFirebaseReady()) return { success: false, error: "Firebase not initialized" };
  try {
    const messaging = getMessaging();
    const response = await messaging.subscribeToTopic(tokens, topic);
    return { success: true, successCount: response.successCount, failureCount: response.failureCount };
  } catch (error) {
    console.error(`FCM subscribeToTopic failed: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function unsubscribeFromTopic(tokens, topic) {
  if (!isFirebaseReady()) return { success: false, error: "Firebase not initialized" };
  try {
    const messaging = getMessaging();
    const response = await messaging.unsubscribeFromTopic(tokens, topic);
    return { success: true, successCount: response.successCount, failureCount: response.failureCount };
  } catch (error) {
    console.error(`FCM unsubscribeFromTopic failed: ${error.message}`);
    return { success: false, error: error.message };
  }
}

module.exports = {
  sendToToken,
  sendToMultipleTokens,
  sendToTopic,
  subscribeToTopic,
  unsubscribeFromTopic,
};
