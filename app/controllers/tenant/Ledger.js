const { Op, Sequelize } = require("sequelize");

exports.createLedgerEntry = async (req, res) => {
  try {
    const { category, type, description, amount, date, paidVia, reference, notes } = req.body;

    if (!category || !type || !description || amount === undefined || !date || !paidVia) {
      return res.status(400).json({
        status: false,
        message: "Category, type, description, amount, date, and paidVia are required",
      });
    }

    const { Ledger } = req.tenantModels;

    const attachment = req.file ? req.file.path : null;
    const academicYearId = req.body.academicYearId || req.academicYearId;

    const entry = await Ledger.create({
      category, type, description, amount, date, paidVia, reference, notes, attachment, academicYearId,
    });

    return res.status(201).json({
      status: true,
      message: "Ledger entry created successfully",
      data: entry,
    });
  } catch (err) {
    console.error("Create Ledger Entry Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAllLedgerEntries = async (req, res) => {
  try {
    const { page = 1, limit = 10, category, from, to, search } = req.query;
    const { Ledger } = req.tenantModels;
    const academicYearId = req.query.academicYearId || req.academicYearId;

    const where = {};
    if (academicYearId) where.academicYearId = academicYearId;
    if (category) where.category = category;
    if (from || to) {
      where.date = {};
      if (from) where.date[Op.gte] = from;
      if (to) where.date[Op.lte] = to;
    }
    if (search) {
      where[Op.or] = [
        { description: { [Op.iLike]: `%${search}%` } },
        { reference: { [Op.iLike]: `%${search}%` } },
        { notes: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Ledger.findAndCountAll({
      where,
      order: [["date", "DESC"], ["createdAt", "DESC"]],
      limit: Number(limit),
      offset,
      distinct: true,
    });

    return res.status(200).json({
      status: true,
      message: "Ledger entries fetched successfully",
      totalRecords: count,
      currentPage: Number(page),
      totalPages: Math.ceil(count / Number(limit)),
      data: rows,
    });
  } catch (err) {
    console.error("Get All Ledger Entries Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getLedgerEntryById = async (req, res) => {
  try {
    const { id } = req.params;
    const { Ledger } = req.tenantModels;

    const entry = await Ledger.findByPk(id);
    if (!entry) {
      return res.status(404).json({ status: false, message: "Ledger entry not found" });
    }

    return res.status(200).json({
      status: true,
      message: "Ledger entry fetched successfully",
      data: entry,
    });
  } catch (err) {
    console.error("Get Ledger Entry By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateLedgerEntry = async (req, res) => {
  try {
    const { id } = req.params;
    const { Ledger } = req.tenantModels;

    const entry = await Ledger.findByPk(id);
    if (!entry) {
      return res.status(404).json({ status: false, message: "Ledger entry not found" });
    }

    const updatableFields = ["category", "type", "description", "amount", "date", "paidVia", "reference", "notes", "academicYearId"];
    const updates = {};
    for (const field of updatableFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (req.file) {
      updates.attachment = req.file.path;
    }

    await entry.update(updates);

    return res.status(200).json({
      status: true,
      message: "Ledger entry updated successfully",
      data: entry,
    });
  } catch (err) {
    console.error("Update Ledger Entry Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteLedgerEntry = async (req, res) => {
  try {
    const { id } = req.params;
    const { Ledger } = req.tenantModels;

    const entry = await Ledger.findByPk(id);
    if (!entry) {
      return res.status(404).json({ status: false, message: "Ledger entry not found" });
    }

    await entry.destroy();

    return res.status(200).json({ status: true, message: "Ledger entry deleted successfully" });
  } catch (err) {
    console.error("Delete Ledger Entry Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTotalExpensesByMonth = async (req, res) => {
  try {
    let { month, year } = req.query;

    const { Ledger } = req.tenantModels;

    if (!month || !year) {
      const now = new Date();
      month = now.getMonth() + 1;
      year = now.getFullYear();
    }

    const m = String(month).padStart(2, "0");
    const lastDay = new Date(year, month, 0).getDate();
    const startDate = `${year}-${m}-01`;
    const endDate = `${year}-${m}-${String(lastDay).padStart(2, "0")}`;

    const totalExpenses = await Ledger.sum("amount", {
      where: {
        type: { [Op.iLike]: "expense" },
        date: { [Op.between]: [startDate, endDate] },
      },
    });

    return res.status(200).json({
      status: true,
      message: "Total expenses fetched successfully",
      data: {
        month,
        year: Number(year),
        totalExpenses: Number(totalExpenses || 0),
      },
    });
  } catch (error) {
    console.error("Get Total Expenses Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getBalanceSheet = async (req, res) => {
  try {
    let { month, year } = req.query;
    const { Ledger, Payment } = req.tenantModels;
    const academicYearId = req.query.academicYearId || req.academicYearId;

    // Default to current month/year
    if (!month || !year) {
      const now = new Date();
      month = now.getMonth() + 1;
      year = now.getFullYear();
    }

    const m = String(month).padStart(2, "0");
    const lastDay = new Date(year, month, 0).getDate();

    const startDate = `${year}-${m}-01`;
    const endDate = `${year}-${m}-${String(lastDay).padStart(2, "0")}`;

    // ---------------- Fee income (Payment table) ----------------
    const paymentWhere = { payment_date: { [Op.between]: [startDate, endDate] } };
    if (academicYearId) paymentWhere.academicYearId = academicYearId;

    const feeIncome = await Payment.findAll({
      attributes: [[Sequelize.fn("SUM", Sequelize.col("amount_received")), "amount"]],
      where: paymentWhere,
      raw: true,
    });
    const totalFeeIncome = Number(feeIncome[0]?.amount || 0);

    // ---------------- Ledger income ----------------
    const ledgerIncomeWhere = {
      type: { [Op.iLike]: "income" },
      date: { [Op.between]: [startDate, endDate] },
    };
    if (academicYearId) ledgerIncomeWhere.academicYearId = academicYearId;

    const ledgerIncome = await Ledger.findAll({
      attributes: ["description", [Sequelize.fn("SUM", Sequelize.col("amount")), "amount"]],
      where: ledgerIncomeWhere,
      group: ["description"],
      raw: true,
    });

    // ---------------- Ledger expenses ----------------
    const expensesWhere = {
      type: { [Op.iLike]: "expense" },
      date: { [Op.between]: [startDate, endDate] },
    };
    if (academicYearId) expensesWhere.academicYearId = academicYearId;

    const expenseRecords = await Ledger.findAll({
      attributes: ["description", [Sequelize.fn("SUM", Sequelize.col("amount")), "amount"]],
      where: expensesWhere,
      group: ["description"],
      raw: true,
    });

    const income = [
      { description: "Fee Collection", amount: totalFeeIncome },
      ...ledgerIncome.map((item) => ({
        description: item.description,
        amount: Number(item.amount || 0),
      })),
    ];

    const expenses = expenseRecords.map((item) => ({
      description: item.description,
      amount: Number(item.amount || 0),
    }));

    // ---------------- Totals ----------------
    const totalIncome = income.reduce((sum, item) => sum + Number(item.amount), 0);
    const totalExpenses = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
    const netPosition = totalIncome - totalExpenses;

    return res.status(200).json({
      status: true,
      message: "Balance sheet fetched successfully",
      data: {
        income,
        expenses,
        totalIncome,
        totalExpenses,
        netPosition,
      },
    });
  } catch (error) {
    console.error("Error fetching balance sheet:", error);

    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};



exports.getDashboard = async (req, res) => {
  try {
    const {
      Payment,
      Ledger,
      StudentFeeAssignment,
      FeeStructure,
      Student
    } = req.tenantModels;

    const academicYearId = req.query.academicYearId || req.academicYearId;

    const today = new Date();

    const startOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    const endOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + 1
    );

    const startOfMonth = new Date(
      today.getFullYear(),
      today.getMonth(),
      1
    );

    // ===========================
    // TODAY COLLECTION
    // ===========================

    const paymentWhere = academicYearId ? { academicYearId } : {};
    const ledgerWhere = academicYearId ? { academicYearId } : {};
    const studentWhere = academicYearId ? { academicYearId } : {};

    const todayCollection =
      Number(
        await Payment.sum("amount_received", {
          where: {
            ...paymentWhere,
            payment_date: {
              [Op.gte]: startOfToday,
              [Op.lt]: endOfToday,
            },
          },
        })
      ) || 0;

    // ===========================
    // MONTH COLLECTION
    // ===========================

    const monthCollection =
      Number(
        await Payment.sum("amount_received", {
          where: {
            ...paymentWhere,
            payment_date: {
              [Op.gte]: startOfMonth,
            },
          },
        })
      ) || 0;

    // ===========================
    // TOTAL INCOME
    // ===========================

    const otherIncome =
      Number(
        await Ledger.sum("amount", {
          where: {
            ...ledgerWhere,
            type: { [Op.iLike]: "income" },
          },
        })
      ) || 0;

    const totalIncome = monthCollection + otherIncome;

    // ===========================
    // TOTAL EXPENSES
    // ===========================

    const totalExpenses =
      Number(
        await Ledger.sum("amount", {
          where: {
            ...ledgerWhere,
            type: { [Op.iLike]: "expense" },
          },
        })
      ) || 0;

    // ===========================
    // NET BALANCE
    // ===========================

    const netBalance = totalIncome - totalExpenses;

    // ===========================
    // PENDING AMOUNT
    // ===========================

    // StudentFeeAssignment has no academicYearId of its own — scope it through the
    // fee structure it belongs to, which does.
    let pendingAmount = 0;
    if (academicYearId) {
      const structuresInYear = await FeeStructure.findAll({
        where: { academicYearId },
        attributes: ["id"],
        raw: true,
      });
      pendingAmount = structuresInYear.length
        ? Number(
            await StudentFeeAssignment.sum("dueAmount", {
              where: { feeStructureId: structuresInYear.map((s) => s.id) },
            })
          ) || 0
        : 0;
    } else {
      pendingAmount = Number(await StudentFeeAssignment.sum("dueAmount")) || 0;
    }

    // ===========================
    // TOTAL STUDENTS
    // ===========================

    const totalStudents = await Student.count({ where: studentWhere });

    // ===========================
    // RECENT PAYMENTS
    // ===========================

    const recentPaymentsRaw = await Payment.findAll({
      where: paymentWhere,
      limit: 5,
      order: [["payment_date", "DESC"]],
    });

    const recentPayments = await Promise.all(
      recentPaymentsRaw.map(async (p) => {
        const s = await Student.findByPk(p.student_id, {
          attributes: ["id", "first_name", "last_name", "admission_number"],
        });
        return {
          ...p.toJSON(),
          student: s
            ? { id: s.id, name: `${s.first_name} ${s.last_name || ""}`.trim(), admission_number: s.admission_number }
            : null,
        };
      })
    );

    // ===========================
    // RECENT EXPENSES
    // ===========================

    const recentExpenses = await Ledger.findAll({
      where: {
        ...ledgerWhere,
        type: { [Op.iLike]: "expense" },
      },
      limit: 5,
      order: [["date", "DESC"]],
    });

    // ===========================
    // PAYMENT MODE SUMMARY
    // ===========================

    const paymentModes = await Payment.findAll({
      where: paymentWhere,
      attributes: [
        "payment_mode",
        [
          Sequelize.fn("SUM", Sequelize.col("amount_received")),
          "amount",
        ],
      ],
      group: ["payment_mode"],
    });

    // ===========================
    // MONTHLY COLLECTION TREND
    // ===========================

    const monthlyTrend = [];

    for (let i = 5; i >= 0; i--) {
      const firstDay = new Date(
        today.getFullYear(),
        today.getMonth() - i,
        1
      );

      const lastDay = new Date(
        today.getFullYear(),
        today.getMonth() - i + 1,
        0,
        23,
        59,
        59
      );

      const total =
        Number(
          await Payment.sum("amount_received", {
            where: {
              ...paymentWhere,
              payment_date: {
                [Op.between]: [firstDay, lastDay],
              },
            },
          })
        ) || 0;

      monthlyTrend.push({
        month: firstDay.toLocaleString("default", {
          month: "short",
        }),
        actual: total,
        target: 350000, // Change as required
      });
    }

    return res.status(200).json({
      status: true,
      message: "Dashboard fetched successfully",

      data: {
        summary: {
          today_collection: todayCollection,
          month_collection: monthCollection,
          other_income: otherIncome,
          total_income: totalIncome,
          total_expenses: totalExpenses,
          net_balance: netBalance,
          pending_amount: pendingAmount,
          total_students: totalStudents,
        },

        monthly_collection_trend: monthlyTrend,

        payment_mode_summary: paymentModes,

        recent_payments: recentPayments,

        recent_expenses: recentExpenses,
      },
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      status: false,
      message: "Failed to fetch dashboard",
      error: error.message,
    });
  }
};