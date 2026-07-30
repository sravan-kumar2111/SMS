const cron = require("node-cron");
const subscriptionService = require("../services/subscriptionService");
const subscriptionNotificationService = require("../services/subscriptionNotificationService");

function startSubscriptionCron() {
  cron.schedule("0 0 * * *", async () => {
    console.log("[SubscriptionCron] Running daily subscription verification...");
    const startTime = Date.now();

    try {
      const result = await subscriptionService.processSubscriptionExpiry(new Date());
      console.log(
        `[SubscriptionCron] Complete: ${result.markedDue} marked DUE, ${result.markedOverdue} marked OVERDUE, ${result.errors.length} errors.`
      );

      if (result.errors.length > 0) {
        console.error("[SubscriptionCron] Errors:", result.errors);
      }
    } catch (err) {
      console.error("[SubscriptionCron] Fatal error:", err.message);
    }

    try {
      await subscriptionNotificationService.processAllNotifications();
    } catch (err) {
      console.error("[SubscriptionCron] Notification error:", err.message);
    }

    const elapsed = Date.now() - startTime;
    console.log(`[SubscriptionCron] Completed in ${elapsed}ms`);
  });

  console.log("[SubscriptionCron] Daily cron job registered (runs at midnight)");
}

module.exports = { startSubscriptionCron };
