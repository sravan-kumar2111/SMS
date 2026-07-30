const subscriptionService = require("../services/subscriptionService");
const { SUBSCRIPTION_STATUS } = require("../services/subscriptionService");
const { SubscriptionPayment, school, SchoolSubscription } = require("../model");

exports.getSubscriptionSummary = async (req, res) => {
  try {
    const summary = await subscriptionService.getSubscriptionSummary();
    return res.status(200).json({ status: true, data: summary });
  } catch (error) {
    console.error("Get Subscription Summary Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getSchoolsByStatus = async (req, res) => {
  try {
    const { status } = req.params;

    let schools;
    if (!status) {
      schools = await subscriptionService.getSchoolsByStatus();
    } else {
      const validStatuses = Object.values(SUBSCRIPTION_STATUS);
      if (!validStatuses.includes(status.toUpperCase())) {
        return res.status(400).json({
          status: false,
          message: `Invalid status. Valid values: ${validStatuses.join(", ")}`,
        });
      }
      schools = await subscriptionService.getSchoolsByStatus(status.toUpperCase());
    }

    const data = schools.map((s) => {
      const sJson = s.toJSON();
      return {
        schoolId: sJson.id,
        schoolName: sJson.school_name,
        email: sJson.email,
        phone: sJson.phone,
        city: sJson.city,
        state: sJson.state,
        subscriptionStatus: sJson.subscription_status,
        planName: sJson.subscription?.name || null,
        billingCycle: sJson.subscription?.billingCycle || null,
        lastPaymentDate: sJson.last_payment_date,
        nextDueDate: sJson.next_due_date,
        isActive: sJson.is_active,
        lockedAt: sJson.locked_at,
        lockedReason: sJson.locked_reason,
      };
    });

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (error) {
    console.error("Get Schools By Status Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getUpcomingRenewals = async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const schools = await subscriptionService.getUpcomingRenewals(days);

    const data = schools.map((s) => {
      const sJson = s.toJSON();
      return {
        schoolId: sJson.id,
        schoolName: sJson.school_name,
        email: sJson.email,
        phone: sJson.phone,
        planName: sJson.subscription?.name || null,
        billingCycle: sJson.subscription?.billingCycle || null,
        nextDueDate: sJson.next_due_date,
        daysUntilDue: Math.ceil(
          (new Date(sJson.next_due_date) - new Date()) / (1000 * 60 * 60 * 24)
        ),
      };
    });

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (error) {
    console.error("Get Upcoming Renewals Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getPaymentHistory = async (req, res) => {
  try {
    const { schoolId } = req.params;

    const where = schoolId ? { schoolId } : {};

    const payments = await SubscriptionPayment.findAll({
      where,
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
      order: [["paymentDate", "DESC"]],
    });

    const data = payments.map((p) => {
      const pJson = p.toJSON();
      return {
        id: pJson.id,
        schoolId: pJson.schoolId,
        schoolName: pJson.school?.school_name || null,
        planName: pJson.planName,
        billingCycle: pJson.billingCycle,
        amount: pJson.amount,
        paymentDate: pJson.paymentDate,
        paymentMode: pJson.paymentMode,
        status: pJson.status,
        renewed: pJson.renewed,
        razorpayPaymentId: pJson.razorpayPaymentId,
        description: pJson.description,
        createdAt: pJson.createdAt,
      };
    });

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (error) {
    console.error("Get Payment History Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getSchoolSubscriptionDetail = async (req, res) => {
  try {
    const { schoolId } = req.params;

    const schoolRecord = await school.findByPk(schoolId, {
      include: [
        {
          model: SchoolSubscription,
          as: "subscription",
        },
      ],
      attributes: [
        "id", "school_name", "email", "phone", "city", "state",
        "subscriptionId", "subscription_status", "is_active",
        "last_payment_date", "next_due_date", "grace_period_days",
        "locked_at", "locked_reason", "createdAt",
      ],
    });

    if (!schoolRecord) {
      return res.status(404).json({ status: false, message: "School not found" });
    }

    const recentPayment = await SubscriptionPayment.findOne({
      where: { schoolId, status: "completed" },
      order: [["paymentDate", "DESC"]],
    });

    const sJson = schoolRecord.toJSON();
    return res.status(200).json({
      status: true,
      data: {
        ...sJson,
        subscription: sJson.subscription || null,
        lastPayment: recentPayment
          ? {
              amount: recentPayment.amount,
              paymentDate: recentPayment.paymentDate,
              paymentMode: recentPayment.paymentMode,
              billingCycle: recentPayment.billingCycle,
              planName: recentPayment.planName,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Get School Subscription Detail Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// =========================================================
//  Revenue Overview — Billing & Plans Dashboard
//  GET /api/revenue-overview
// =========================================================
exports.getRevenueOverview = async (req, res) => {
  try {
    const data = await subscriptionService.getRevenueOverview();
    return res.status(200).json({ status: true, data });
  } catch (error) {
    console.error("Revenue Overview Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};
