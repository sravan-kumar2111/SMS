const { school, SchoolSubscription, SubscriptionPayment } = require("../model");
const { Op } = require("sequelize");
const sequelize = require("../../config/database.config");

const SUBSCRIPTION_STATUS = {
  TRIAL: "TRIAL",
  PENDING: "PENDING",
  PAID: "PAID",
  DUE: "DUE",
  OVERDUE: "OVERDUE",
  SUSPENDED: "SUSPENDED",
  CANCELLED: "CANCELLED",
};

class SubscriptionService {

  calculateNextDueDate(paymentDate, billingCycle) {
    const date = new Date(paymentDate);
    if (billingCycle === "ANNUAL") {
      date.setFullYear(date.getFullYear() + 1);
    } else {
      date.setMonth(date.getMonth() + 1);
    }
    return date;
  }

  async recordPayment({ amount, schoolId, paymentDate, paymentMode, razorpayPaymentId, description, renewed }) {
    const transaction = await sequelize.transaction();

    try {
      const schoolRecord = await school.findByPk(schoolId, {
        include: [{ model: SchoolSubscription, as: "subscription" }],
        transaction,
      });

      if (!schoolRecord) {
        throw Object.assign(new Error("School not found"), { statusCode: 404 });
      }

      const payDate = paymentDate ? new Date(paymentDate) : new Date();
      const subscription = schoolRecord.subscription;
      const billingCycle = subscription?.billingCycle || "MONTHLY";
      const planName = subscription?.name || null;

      const nextDueDate = this.calculateNextDueDate(payDate, billingCycle);

      const payment = await SubscriptionPayment.create({
        amount,
        schoolId,
        paymentDate: payDate,
        paymentMode,
        razorpayPaymentId,
        description,
        renewed: renewed || false,
        status: "completed",
        planName,
        billingCycle,
      }, { transaction });

      await schoolRecord.update({
        subscription_status: SUBSCRIPTION_STATUS.PAID,
        is_active: true,
        last_payment_date: payDate,
        next_due_date: nextDueDate,
        locked_at: null,
        locked_reason: null,
      }, { transaction });

      await transaction.commit();

      return {
        payment,
        school: schoolRecord,
        nextDueDate,
        billingCycle,
      };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async processSubscriptionExpiry(targetDate) {
    const today = new Date(targetDate);
    today.setHours(0, 0, 0, 0);

    const todayStr = today.toISOString().split("T")[0];

    const results = {
      markedDue: 0,
      markedOverdue: 0,
      errors: [],
    };

    const schoolsToDue = await school.findAll({
      where: {
        next_due_date: todayStr,
        subscription_status: { [Op.ne]: SUBSCRIPTION_STATUS.CANCELLED },
        is_active: true,
      },
    });

    for (const s of schoolsToDue) {
      try {
        await s.update({
          subscription_status: SUBSCRIPTION_STATUS.DUE,
        });
        results.markedDue++;
      } catch (err) {
        results.errors.push({ schoolId: s.id, error: err.message });
      }
    }

    const overdueSchools = await school.findAll({
      where: {
        next_due_date: { [Op.lt]: todayStr },
        subscription_status: { [Op.notIn]: [SUBSCRIPTION_STATUS.OVERDUE, SUBSCRIPTION_STATUS.CANCELLED] },
      },
    });

    for (const s of overdueSchools) {
      try {
        const graceDays = s.grace_period_days || 5;
        const dueDate = new Date(s.next_due_date);
        const graceEnd = new Date(dueDate);
        graceEnd.setDate(graceEnd.getDate() + graceDays);
        graceEnd.setHours(23, 59, 59, 999);

        if (today > graceEnd) {
          await s.update({
            subscription_status: SUBSCRIPTION_STATUS.OVERDUE,
            is_active: false,
            locked_at: new Date(),
            locked_reason: "Subscription expired",
          });
          results.markedOverdue++;
        } else if (s.subscription_status !== SUBSCRIPTION_STATUS.DUE) {
          await s.update({
            subscription_status: SUBSCRIPTION_STATUS.DUE,
          });
          results.markedDue++;
        }
      } catch (err) {
        results.errors.push({ schoolId: s.id, error: err.message });
      }
    }

    return results;
  }

  async getSubscriptionSummary() {
    const [
      totalSchools,
      active,
      trial,
      grace,
      expired,
      locked,
      paidSchools,
    ] = await Promise.all([
      school.count(),
      school.count({ where: { subscription_status: SUBSCRIPTION_STATUS.PAID } }),
      school.count({ where: { subscription_status: SUBSCRIPTION_STATUS.TRIAL } }),
      school.count({ where: { subscription_status: SUBSCRIPTION_STATUS.DUE } }),
      school.count({ where: { subscription_status: SUBSCRIPTION_STATUS.OVERDUE } }),
      school.count({ where: { subscription_status: SUBSCRIPTION_STATUS.SUSPENDED } }),
      school.findAll({
        where: { subscription_status: SUBSCRIPTION_STATUS.PAID },
        include: [{ model: SchoolSubscription, as: "subscription" }],
        attributes: ["id"],
      }),
    ]);

    let monthlyRevenue = 0;
    let annualRevenue = 0;

    for (const s of paidSchools) {
      const sub = s.subscription;
      if (!sub) continue;
      if (sub.billingCycle === "ANNUAL") {
        annualRevenue += sub.annualPrice || 0;
      } else {
        monthlyRevenue += sub.monthlyPrice || 0;
      }
    }

    return {
      totalSchools,
      active,
      trial,
      expired,
      grace,
      locked,
      monthlyRevenue,
      annualRevenue,
    };
  }

  async getSchoolsByStatus(status) {
    const where = status ? { subscription_status: status } : {};
    return school.findAll({
      where,
      include: [{ model: SchoolSubscription, as: "subscription" }],
      order: [["next_due_date", "ASC"]],
    });
  }

  async getUpcomingRenewals(days = 7) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + days);

    const todayStr = today.toISOString().split("T")[0];
    const endDateStr = endDate.toISOString().split("T")[0];

    return school.findAll({
      where: {
        next_due_date: {
          [Op.between]: [todayStr, endDateStr],
        },
        subscription_status: {
          [Op.notIn]: [SUBSCRIPTION_STATUS.CANCELLED, SUBSCRIPTION_STATUS.OVERDUE],
        },
      },
      include: [{ model: SchoolSubscription, as: "subscription" }],
      order: [["next_due_date", "ASC"]],
    });
  }

  async getSchoolsDueForNotification(daysBeforeDue) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + daysBeforeDue);
    const targetStr = targetDate.toISOString().split("T")[0];

    return school.findAll({
      where: {
        next_due_date: targetStr,
        subscription_status: {
          [Op.notIn]: [SUBSCRIPTION_STATUS.CANCELLED, SUBSCRIPTION_STATUS.OVERDUE],
        },
        is_active: true,
      },
      include: [{ model: SchoolSubscription, as: "subscription" }],
    });
  }

  async getExpiredWithinGracePeriod() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split("T")[0];

    return school.findAll({
      where: {
        next_due_date: { [Op.lt]: todayStr },
        subscription_status: SUBSCRIPTION_STATUS.DUE,
        is_active: true,
      },
    });
  }

  async suspendSchool(schoolId, reason = "Subscription expired") {
    const schoolRecord = await school.findByPk(schoolId);
    if (!schoolRecord) {
      throw Object.assign(new Error("School not found"), { statusCode: 404 });
    }
    await schoolRecord.update({
      subscription_status: SUBSCRIPTION_STATUS.SUSPENDED,
      is_active: false,
      locked_at: new Date(),
      locked_reason: reason,
    });
    return schoolRecord;
  }

  async reactivateSchool(schoolId) {
    const schoolRecord = await school.findByPk(schoolId, {
      include: [{ model: SchoolSubscription, as: "subscription" }],
    });
    if (!schoolRecord) {
      throw Object.assign(new Error("School not found"), { statusCode: 404 });
    }
    return schoolRecord;
  }

  // =========================================================
  //  Revenue Overview for Billing & Plans Dashboard
  //  Returns: KPI cards, MRR growth, revenue by plan,
  //           top schools by revenue
  // =========================================================
  async getRevenueOverview() {
    const s = require("sequelize");

    const now = new Date();
    const sevenDays = new Date(now);
    sevenDays.setDate(sevenDays.getDate() + 7);

    const [
      mrrRows,
      pendingCount,
      overdueRows,
      growthRows,
      planRows,
      topRows,
    ] = await Promise.all([

      // ── MRR & ARR ────────────────────────────────────────
      sequelize.query(`
        SELECT
          COALESCE(SUM(
            CASE WHEN ss."billingCycle" = 'ANNUAL'
              THEN ss."annualPrice" / 12.0
              ELSE ss."monthlyPrice"
            END
          ), 0) AS mrr
        FROM schools s
        INNER JOIN school_subscriptions ss ON s."subscriptionId" = ss.id
        WHERE s.subscription_status = 'PAID'
          AND s.is_active = true
      `, { type: sequelize.QueryTypes.SELECT }),

      // ── Pending Renewals (due within 7 days) ─────────────
      school.count({
        where: {
          is_active: true,
          subscription_status: {
            [Op.in]: [SUBSCRIPTION_STATUS.PAID, SUBSCRIPTION_STATUS.DUE],
          },
          next_due_date: { [Op.lte]: sevenDays },
        },
      }),

      // ── Overdue Payments ─────────────────────────────────
      sequelize.query(`
        SELECT
          COUNT(*) AS count,
          COALESCE(SUM(
            CASE WHEN ss."billingCycle" = 'ANNUAL'
              THEN ss."annualPrice"
              ELSE ss."monthlyPrice"
            END
          ), 0) AS total_amount
        FROM schools s
        INNER JOIN school_subscriptions ss ON s."subscriptionId" = ss.id
        WHERE s.subscription_status = 'OVERDUE'
      `, { type: sequelize.QueryTypes.SELECT }),

      // ── MRR Growth (last 6 months) ───────────────────────
      sequelize.query(`
        SELECT
          TO_CHAR(DATE_TRUNC('month', sp."paymentDate"), 'YYYY-MM') AS month,
          COALESCE(SUM(sp.amount), 0) AS revenue,
          COUNT(*) AS payment_count
        FROM subscription_payments sp
        WHERE sp.status = 'completed'
          AND sp."paymentDate" >= DATE_TRUNC('month', CURRENT_DATE - INTERVAL '6 months')
        GROUP BY DATE_TRUNC('month', sp."paymentDate")
        ORDER BY month ASC
      `, { type: sequelize.QueryTypes.SELECT }),

      // ── Revenue by Plan ──────────────────────────────────
      sequelize.query(`
        SELECT
          COALESCE(sp."planName", 'Unknown') AS plan_name,
          COUNT(DISTINCT sp."schoolId") AS school_count,
          COUNT(*) AS payment_count,
          COALESCE(SUM(sp.amount), 0) AS total_revenue
        FROM subscription_payments sp
        WHERE sp.status = 'completed'
        GROUP BY sp."planName"
        ORDER BY total_revenue DESC
      `, { type: sequelize.QueryTypes.SELECT }),

      // ── Top Schools by Revenue ───────────────────────────
      sequelize.query(`
        SELECT
          s.id AS school_id,
          s.school_name,
          s.email,
          s.school_code,
          s.subscription_status,
          COALESCE(SUM(sp.amount), 0) AS total_revenue,
          COUNT(sp.id) AS payment_count,
          MAX(sp."paymentDate") AS last_payment_date
        FROM schools s
        INNER JOIN subscription_payments sp
          ON s.id = sp."schoolId" AND sp.status = 'completed'
        GROUP BY s.id, s.school_name, s.email, s.school_code, s.subscription_status
        ORDER BY total_revenue DESC
        LIMIT 10
      `, { type: sequelize.QueryTypes.SELECT }),
    ]);

    // ── Assemble response ──────────────────────────────────
    const mrr = Number(mrrRows[0]?.mrr) || 0;

    return {
      kpiCards: {
        totalMrr: Math.round(mrr * 100) / 100,
        arr: Math.round(mrr * 12 * 100) / 100,
        pendingRenewals: pendingCount,
        overduePayments: {
          count: Number(overdueRows[0]?.count) || 0,
          totalAmount: Math.round((Number(overdueRows[0]?.total_amount) || 0) * 100) / 100,
        },
      },
      mrrGrowth: growthRows.map((r) => ({
        month: r.month,
        revenue: Number(r.revenue) || 0,
        paymentCount: Number(r.payment_count) || 0,
      })),
      revenueByPlan: planRows.map((r) => ({
        planName: r.plan_name,
        schoolCount: Number(r.school_count) || 0,
        paymentCount: Number(r.payment_count) || 0,
        totalRevenue: Number(r.total_revenue) || 0,
      })),
      topSchools: topRows.map((r) => ({
        schoolId: r.school_id,
        schoolName: r.school_name,
        email: r.email,
        schoolCode: r.school_code,
        status: r.subscription_status,
        totalRevenue: Number(r.total_revenue) || 0,
        paymentCount: Number(r.payment_count) || 0,
        lastPaymentDate: r.last_payment_date,
      })),
    };
  }
}

module.exports = new SubscriptionService();
module.exports.SUBSCRIPTION_STATUS = SUBSCRIPTION_STATUS;
