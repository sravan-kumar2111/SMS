const { Op, fn, col, literal } = require("sequelize");
const db = require("../model/index");

exports.getDashboardData = async () => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), 1);

  const [
    totalSchools,
    activeSchools,
    monthlyRevenue,
    revenueGrowth,
    recentSchools,
    criticalTickets,
    schoolList
  ] = await Promise.all([
    db.school.count(),
    db.school.count({ where: { is_active: true } }),
    db.SubscriptionPayment.sum("amount", {
      where: {
        status: "completed",
        paymentDate: { [Op.gte]: startOfMonth }
      }
    }),
    db.SubscriptionPayment.findAll({
      attributes: [
        [literal(`DATE_TRUNC('month', "paymentDate")`), "month"],
        [fn("SUM", col("amount")), "total"],
        [fn("COUNT", col("id")), "count"]
      ],
      where: {
        status: "completed",
        paymentDate: { [Op.gte]: twelveMonthsAgo }
      },
      group: [literal(`DATE_TRUNC('month', "paymentDate")`)],
      order: [[literal(`DATE_TRUNC('month', "paymentDate")`), "ASC"]],
      raw: true
    }),
    db.school.findAll({
      include: [
        { model: db.SchoolSubscription, as: "subscription", attributes: ["name"] }
      ],
      order: [["createdAt", "DESC"]],
      limit: 5,
      attributes: ["id", "school_name", "city", "state", "createdAt"]
    }),
    db.SupportTicket.findAll({
      include: [
        { model: db.school, as: "school", attributes: ["school_name"] }
      ],
      where: { priority: "urgent" },
      order: [["createdAt", "DESC"]],
      limit: 5,
      attributes: ["id", "subject", "priority", "status", "createdAt", "schoolId"]
    }),
    db.school.findAll({
      include: [
        { model: db.SchoolSubscription, as: "subscription", attributes: ["name"] }
      ],
      where: { is_active: true },
      attributes: ["id", "school_name", "next_due_date", "updatedAt"],
      order: [["updatedAt", "DESC"]]
    })
  ]);

  const usageToday = totalSchools > 0
    ? Math.round((activeSchools / totalSchools) * 100) + "%"
    : "0%";

  const schoolActivity = schoolList.map(s => ({
    schoolId: s.id,
    schoolName: s.school_name,
    subscriptionPlan: s.subscription?.name || "N/A",
    attendanceMarked: false,
    feeAlerts: s.next_due_date ? new Date(s.next_due_date) < now : false,
    lastActive: s.updatedAt
  }));

  const revenueChart = revenueGrowth.map(r => ({
    month: r.month,
    total: parseFloat(r.total) || 0,
    count: parseInt(r.count) || 0
  }));

  const onboardedSchools = recentSchools.map(s => ({
    schoolId: s.id,
    schoolName: s.school_name,
    location: [s.city, s.state].filter(Boolean).join(", ") || "N/A",
    subscriptionPlan: s.subscription?.name || "N/A",
    createdAt: s.createdAt
  }));

  const tickets = criticalTickets.map(t => ({
    ticketId: t.id,
    schoolName: t.school?.school_name || "Unknown",
    subject: t.subject,
    priority: t.priority,
    status: t.status,
    createdAt: t.createdAt
  }));

  return {
    overviewCards: {
      totalSchools,
      activeSchools,
      monthlyRevenue: monthlyRevenue || 0,
      usageToday
    },
    schoolActivity,
    platformHealth: {
      apiServer: { status: "operational", uptime: Math.floor(process.uptime()) },
      workflowStatus: { status: "operational" },
      whatsappGateway: { status: "operational" },
      database: { status: "connected" },
      scheduledJobs: {
        feeReminder: { status: "active", lastRun: null },
        attendanceCheck: { status: "active", lastRun: null },
        monthlyReport: { status: "active", lastRun: null },
        subscriptionCheck: { status: "active", lastRun: null }
      }
    },
    revenueGrowth: revenueChart,
    recentSchools: onboardedSchools,
    criticalTickets: tickets
  };
};
