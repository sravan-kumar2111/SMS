const { school } = require("../model");

module.exports = async (req, res, next) => {
  try {
    const organizationId = req.user?.organization_id || req.context?.organization_id;
    const schoolId = req.body?.schoolId || req.params?.schoolId || req.query?.schoolId;

    const targetSchoolId = schoolId || organizationId;

    if (!targetSchoolId) {
      return next();
    }

    const schoolRecord = await school.findByPk(targetSchoolId, {
      attributes: ["id", "is_active", "subscription_status", "locked_reason"],
    });

    if (!schoolRecord) {
      return next();
    }

    if (!schoolRecord.is_active) {
      return res.status(403).json({
        status: false,
        message: schoolRecord.locked_reason
          ? `Your subscription has expired. Please renew your subscription.`
          : "Access denied. Your account has been suspended.",
        code: "SUBSCRIPTION_SUSPENDED",
      });
    }

    if (schoolRecord.subscription_status === "CANCELLED") {
      return res.status(403).json({
        status: false,
        message: "Your subscription has been cancelled. Please contact support.",
        code: "SUBSCRIPTION_CANCELLED",
      });
    }

    next();
  } catch (error) {
    console.error("checkSubscriptionStatus error:", error);
    next();
  }
};
