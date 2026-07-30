const subscriptionService = require("./subscriptionService");
const { school } = require("../model");
const { sendEmail } = require("../utils/mailer");

class SubscriptionNotificationService {

  async processAllNotifications() {
    const results = { sent7Days: 0, sent3Days: 0, sentDue: 0, sentGrace: 0, errors: [] };

    const [schools7Days, schools3Days, schoolsDue, schoolsInGrace] = await Promise.all([
      subscriptionService.getSchoolsDueForNotification(7),
      subscriptionService.getSchoolsDueForNotification(3),
      this._getSchoolsDueToday(),
      subscriptionService.getExpiredWithinGracePeriod(),
    ]);

    for (const s of schools7Days) {
      try {
        await this.sendDueReminder(s, 7);
        results.sent7Days++;
      } catch (err) {
        results.errors.push({ schoolId: s.id, type: "7days", error: err.message });
      }
    }

    for (const s of schools3Days) {
      try {
        await this.sendDueReminder(s, 3);
        results.sent3Days++;
      } catch (err) {
        results.errors.push({ schoolId: s.id, type: "3days", error: err.message });
      }
    }

    for (const s of schoolsDue) {
      try {
        await this.sendDueTodayReminder(s);
        results.sentDue++;
      } catch (err) {
        results.errors.push({ schoolId: s.id, type: "due", error: err.message });
      }
    }

    for (const s of schoolsInGrace) {
      try {
        await this.sendGracePeriodReminder(s);
        results.sentGrace++;
      } catch (err) {
        results.errors.push({ schoolId: s.id, type: "grace", error: err.message });
      }
    }

    return results;
  }

  async _getSchoolsDueToday() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split("T")[0];

    return school.findAll({
      where: {
        next_due_date: todayStr,
        is_active: true,
      },
      include: [{ association: "subscription" }],
    });
  }

  async sendDueReminder(schoolRecord, daysBefore) {
    const planName = schoolRecord.subscription?.name || "Subscription";
    const email = schoolRecord.email;

    if (!email) return;

    const subject = daysBefore === 7
      ? "Reminder: Your subscription is due in 7 days"
      : "Reminder: Your subscription is due in 3 days";

    const message = `Dear ${schoolRecord.school_name},

This is a reminder that your ${planName} is due for renewal in ${daysBefore} days.

Your next due date: ${schoolRecord.next_due_date}

Please ensure timely payment to avoid any interruption in service.

Thank you,
VidyaTrack Team`;

    await sendEmail({ to: email, subject, html: message.replace(/\n/g, "<br>") }).catch(() => {});
  }

  async sendDueTodayReminder(schoolRecord) {
    const email = schoolRecord.email;
    if (!email) return;

    const subject = "Your subscription is due today";
    const message = `Dear ${schoolRecord.school_name},

Your subscription payment is due today (${schoolRecord.next_due_date}).

Please make the payment at your earliest convenience to ensure uninterrupted access.

Thank you,
VidyaTrack Team`;

    await sendEmail({ to: email, subject, html: message.replace(/\n/g, "<br>") }).catch(() => {});
  }

  async sendGracePeriodReminder(schoolRecord) {
    const email = schoolRecord.email;
    if (!email) return;

    const graceDays = schoolRecord.grace_period_days || 5;
    const dueDate = new Date(schoolRecord.next_due_date);
    const graceEnd = new Date(dueDate);
    graceEnd.setDate(graceEnd.getDate() + graceDays);

    const subject = "Urgent: Subscription overdue - grace period active";
    const message = `Dear ${schoolRecord.school_name},

Your subscription payment was due on ${schoolRecord.next_due_date}.

You are currently in a grace period. Your account will be suspended if payment is not received by ${graceEnd.toISOString().split("T")[0]}.

Please make the payment immediately to avoid service interruption.

Thank you,
VidyaTrack Team`;

    await sendEmail({ to: email, subject, html: message.replace(/\n/g, "<br>") }).catch(() => {});
  }

  async sendSuspensionNotification(schoolRecord) {
    const email = schoolRecord.email;
    if (!email) return;

    const subject = "Your subscription has been suspended";
    const message = `Dear ${schoolRecord.school_name},

Your subscription has been suspended due to non-payment.

To restore access, please complete your payment. Once payment is received, your account will be reactivated immediately.

If you have any questions, please contact our support team.

Thank you,
VidyaTrack Team`;

    await sendEmail({ to: email, subject, html: message.replace(/\n/g, "<br>") }).catch(() => {});
  }

  async sendPaymentConfirmation(schoolRecord, payment) {
    const email = schoolRecord.email;
    if (!email) return;

    const subject = "Payment received - subscription active";
    const message = `Dear ${schoolRecord.school_name},

Thank you for your payment of ₹${payment.amount}.

Your subscription is now active.
Next due date: ${schoolRecord.next_due_date}

Thank you,
VidyaTrack Team`;

    await sendEmail({ to: email, subject, html: message.replace(/\n/g, "<br>") }).catch(() => {});
  }
}

module.exports = new SubscriptionNotificationService();
