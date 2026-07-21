const { Op, Sequelize } = require("sequelize");
const PDFDocument = require("pdfkit");
const path = require("path");
const fs = require("fs");
const { createHeaderDrawer } = require("../../utils/pdfSchoolHeader");

exports.createPayslip = async (req, res) => {
  try {
    const {
      staff_id, academicYearId, month, year,
      bonus = 0, overtime = 0, extra_class_payment = 0,
    } = req.body;

    const { Payslip, Staff, Payroll, StaffAttendance } = req.tenantModels;

    if (!staff_id || !month || !year) {
      return res.status(400).json({
        status: false,
        message: "staff_id, month and year are required",
      });
    }

    if (month < 1 || month > 12) {
      return res.status(400).json({
        status: false,
        message: "Month must be between 1 and 12",
      });
    }

    const staff = await Staff.findByPk(staff_id);
    if (!staff) {
      return res.status(404).json({
        status: false,
        message: "Staff not found",
      });
    }

    const payroll = await Payroll.findOne({ where: { staff_id } }) || {};

    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    const daysInMonth = endDate.getDate();

    // const attendanceRecords = await StaffAttendance.findAll({
    //   where: {
    //     staff_id,
    //     date: { [Op.between]: [startDate, endDate] },
    //   },
    // });

    // if (!attendanceRecords.length) {
    //   return res.status(404).json({
    //     status: false,
    //     message: "Attendance not found for this staff in the selected month and year",
    //   });
    // }

    // const present_days = attendanceRecords.filter(
    //   (a) => a.status.toLowerCase() === "present"
    // ).length;

    // const absent_days = attendanceRecords.filter(
    //   (a) => a.status.toLowerCase() === "absent"
    // ).length;
const attendanceRecords = await StaffAttendance.findAll({
  where: {
    staff_id,
    date: {
      [Op.between]: [startDate, endDate],
    },
  },
});

if (!attendanceRecords.length) {
  return res.status(404).json({
    status: false,
    message: "Attendance not found for this staff in the selected month and year",
  });
}

const present_days = attendanceRecords.filter(
  (a) => a.status?.toLowerCase() === "present"
).length;

const leave_days = attendanceRecords.filter(
  (a) => a.status?.toLowerCase() === "leave"
).length;

const holiday_days = attendanceRecords.filter(
  (a) => a.status?.toLowerCase() === "holiday"
).length;

// Treat any remaining days as absent
const absent_days =
  daysInMonth - present_days - leave_days - holiday_days;
    const monthly_salary = Number(payroll.salary || staff.salary || 0);
    const dailySalary = daysInMonth > 0 ? monthly_salary / daysInMonth : 0;

    const hra = Number(payroll.hra || 0);
    const transport_allowance = Number(payroll.transport_allowance || 0);
    const other_allowance = Number(payroll.other_allowance || 0);
    const professional_tax = Number(payroll.professional_tax || 0);
    const tds_monthly = Number(payroll.tds_monthly || 0);
    const pf_percentage = Number(payroll.pf_percentage || 0);

    const bonusAmt = Number(bonus || 0);
    const overtimeAmt = Number(overtime || 0);
    const extraClassAmt = Number(extra_class_payment || 0);

    const pf = Number(((pf_percentage / 100) * monthly_salary).toFixed(2));
    const leave_deduction = Number((absent_days * dailySalary).toFixed(2));

    const total_earnings = Number(
      (
        hra +
        transport_allowance +
        other_allowance +
        bonusAmt +
        overtimeAmt +
        extraClassAmt
      ).toFixed(2)
    );

    const total_deductions = Number(
      (
        professional_tax +
        tds_monthly +
        pf +
        leave_deduction
      ).toFixed(2)
    );

    const net_salary = Number(
      (monthly_salary + total_earnings - total_deductions).toFixed(2)
    );

    const payValues = {
      staff_id,
      academicYearId,
      month,
      year,
      present_days,
      absent_days,
      base_gross_salary: monthly_salary,
      hra,
      transport_allowance,
      other_allowance,
      professional_tax,
      tds_monthly,
      pf,
      bonus: bonusAmt,
      overtime: overtimeAmt,
      extra_class_payment: extraClassAmt,
      statutory_deduction: 0,
      leave_deduction,
      other_deduction: 0,
      total_earnings,
      total_deductions,
      net_salary,
      payment_status: "Pending",
    };

    const existing = await Payslip.findOne({
      where: { staff_id, month, year },
      paranoid: false,
    });

    if (existing && existing.deletedAt) {
      await existing.restore();
      await existing.update(payValues);
      var payslip = existing;
    } else {
      var [payslip] = await Payslip.upsert(payValues);
    }

    const gross_salary = Number((monthly_salary + total_earnings).toFixed(2));

    return res.status(201).json({
      status: true,
      message: "Payslip generated successfully",
      data: {
        id: payslip.id,
        staff_id: payslip.staff_id,
        staff_name: staff.name,
        month: payslip.month,
        year: payslip.year,
        present_days: payslip.present_days,
        absent_days: payslip.absent_days,
        base_salary: monthly_salary,
        earnings: {
          hra: payslip.hra,
          transport_allowance: payslip.transport_allowance,
          other_allowance: payslip.other_allowance,
          bonus: payslip.bonus,
          overtime: payslip.overtime,
          extra_class_payment: payslip.extra_class_payment,
          total_earnings: payslip.total_earnings,
        },
        gross_salary,
        deductions: {
          professional_tax: payslip.professional_tax,
          tds_monthly: payslip.tds_monthly,
          pf: payslip.pf,
          leave_deduction: payslip.leave_deduction,
          total_deductions: payslip.total_deductions,
        },
        net_salary: payslip.net_salary,
        payment_status: payslip.payment_status,
      },
    });
  } catch (error) {
    console.error("Create Payslip Error:", error);
    return res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

exports.getAllPayslips = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { month, year, staff_id, payment_status, academicYearId: qAcademicYearId } = req.query;

    const { Payslip, Staff } = req.tenantModels;

    const where = {};

    if (month) where.month = Number(month);
    if (year) where.year = Number(year);
    if (staff_id) where.staff_id = staff_id;
    if (payment_status) where.payment_status = payment_status;
    const ayId = qAcademicYearId || req.context.academicYearId;
    if (ayId) where.academicYearId = ayId;

    const { count, rows } = await Payslip.findAndCountAll({
      where,
      include: [
        {
          model: Staff,
          as: "staff",
          required: false,
          attributes: [
            "id",
            "name",
            "email",
            "phone",
            "emp_number",
            "salary",
            "role",
            "status",
          ],
        },
      ],
      order: [
        ["year", "DESC"],
        ["month", "DESC"],
        ["createdAt", "DESC"],
      ],
      limit,
      offset,
      distinct: true,
    });

    const payslips = rows.map((p) => ({
      id: p.id,
      staff_id: p.staff_id,
      staff_name: p.staff?.name || null,
      academicYearId: p.academicYearId,
      month: p.month,
      year: p.year,
      present_days: p.present_days || 0,
      absent_days: p.absent_days || 0,
      base_salary: p.base_gross_salary || 0,
      hra: p.hra || 0,
      transport_allowance: p.transport_allowance || 0,
      other_allowance: p.other_allowance || 0,
      bonus: p.bonus || 0,
      overtime: p.overtime || 0,
      extra_class_payment: p.extra_class_payment || 0,
      total_earnings: p.total_earnings || 0,
      gross_salary: Number(
        (Number(p.base_gross_salary || 0) + Number(p.total_earnings || 0)).toFixed(2)
      ),
      professional_tax: p.professional_tax || 0,
      tds_monthly: p.tds_monthly || 0,
      pf: p.pf || 0,
      leave_deduction: p.leave_deduction || 0,
      total_deductions: p.total_deductions || 0,
      net_salary: p.net_salary || 0,
      payment_status: p.payment_status,
    }));

    return res.status(200).json({
      status: true,
      message: "Payslips fetched successfully",
      totalRecords: count,
      currentPage: page,
      totalPages: Math.ceil(count / limit),
      data: payslips,
    });
  } catch (error) {
    console.error("Get All Payslips Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

exports.getPayslipById = async (req, res) => {
  try {
    const { id } = req.params;
    const { Payslip, Staff } = req.tenantModels;

    const payslip = await Payslip.findByPk(id, {
      include: [
        {
          model: Staff,
          as: "staff",
          attributes: ["id", "name", "email", "phone", "emp_number", "salary", "role", "department_id", "status"],
        },
      ],
    });

    if (!payslip) {
      return res.status(404).json({ status: false, message: "Payslip not found" });
    }

    const data = {
      id: payslip.id,
      staff_id: payslip.staff_id,
      staff_name: payslip.staff?.name || null,
      academicYearId: payslip.academicYearId,
      month: payslip.month,
      year: payslip.year,
      present_days: payslip.present_days,
      absent_days: payslip.absent_days,
      base_salary: payslip.base_gross_salary,
      hra: payslip.hra,
      transport_allowance: payslip.transport_allowance,
      other_allowance: payslip.other_allowance,
      bonus: payslip.bonus,
      overtime: payslip.overtime,
      extra_class_payment: payslip.extra_class_payment,
      total_earnings: payslip.total_earnings,
      gross_salary: Number(((payslip.base_gross_salary || 0) + (payslip.total_earnings || 0)).toFixed(2)),
      professional_tax: payslip.professional_tax,
      tds_monthly: payslip.tds_monthly,
      pf: payslip.pf,
      leave_deduction: payslip.leave_deduction,
      total_deductions: payslip.total_deductions,
      net_salary: payslip.net_salary,
      payment_status: payslip.payment_status,
    };

    return res.status(200).json({ status: true, message: "Payslip fetched successfully", data });
  } catch (err) {
    console.error("Get Payslip By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updatePayslip = async (req, res) => {
  try {
    const { id } = req.params;
    const { Payslip, Staff } = req.tenantModels;

    const payslip = await Payslip.findByPk(id);
    if (!payslip) {
      return res.status(404).json({ status: false, message: "Payslip not found" });
    }

    const updatableFields = [
      "present_days",
      "absent_days",
      "base_gross_salary",
      "bonus",
      "overtime",
      "extra_class_payment",
      "statutory_deduction",
      "leave_deduction",
      "other_deduction",
      "payment_method",
      "payment_date",
      "remarks",
      "payment_status",
    ];

    const updates = {};
    for (const field of updatableFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (req.body.month !== undefined) {
      if (req.body.month < 1 || req.body.month > 12) {
        return res.status(400).json({ status: false, message: "Month must be between 1 and 12" });
      }
      updates.month = req.body.month;
    }
    if (req.body.year !== undefined) {
      updates.year = req.body.year;
    }
    if (req.body.academicYearId !== undefined) {
      updates.academicYearId = req.body.academicYearId;
    }
    if (req.body.staff_id !== undefined) {
      const staff = await Staff.findByPk(req.body.staff_id);
      if (!staff) {
        return res.status(404).json({ status: false, message: "Staff not found" });
      }
      updates.staff_id = req.body.staff_id;
    }

    const baseSalary = Number(updates.base_gross_salary !== undefined ? updates.base_gross_salary : payslip.base_gross_salary || 0);
    const hra = Number(payslip.hra || 0);
    const transport_allowance = Number(payslip.transport_allowance || 0);
    const other_allowance = Number(payslip.other_allowance || 0);
    const bonusAmt = Number(updates.bonus !== undefined ? updates.bonus : payslip.bonus || 0);
    const overtimeAmt = Number(updates.overtime !== undefined ? updates.overtime : payslip.overtime || 0);
    const extraClassAmt = Number(updates.extra_class_payment !== undefined ? updates.extra_class_payment : payslip.extra_class_payment || 0);
    const professional_tax = Number(payslip.professional_tax || 0);
    const tds_monthly = Number(payslip.tds_monthly || 0);
    const pf = Number(payslip.pf || 0);
    const leaveAmt = Number(updates.leave_deduction !== undefined ? updates.leave_deduction : payslip.leave_deduction || 0);
    const statutoryAmt = Number(updates.statutory_deduction !== undefined ? updates.statutory_deduction : payslip.statutory_deduction || 0);
    const otherAmt = Number(updates.other_deduction !== undefined ? updates.other_deduction : payslip.other_deduction || 0);

    updates.total_earnings = Number(
      (hra + transport_allowance + other_allowance + bonusAmt + overtimeAmt + extraClassAmt).toFixed(2)
    );
    updates.total_deductions = Number(
      (professional_tax + tds_monthly + pf + leaveAmt + statutoryAmt + otherAmt).toFixed(2)
    );
    updates.net_salary = Number(
      Math.max(0, baseSalary + updates.total_earnings - updates.total_deductions).toFixed(2)
    );

    await payslip.update(updates);

    const updated = await Payslip.findByPk(id, {
      include: [
        {
          model: Staff,
          as: "staff",
          attributes: ["id", "name", "email", "phone", "emp_number", "salary", "role", "status"],
        },
      ],
    });

    const responseData = {
      id: updated.id,
      staff_id: updated.staff_id,
      staff_name: updated.staff?.name || null,
      academicYearId: updated.academicYearId,
      month: updated.month,
      year: updated.year,
      present_days: updated.present_days,
      absent_days: updated.absent_days,
      base_salary: updated.base_gross_salary,
      hra: updated.hra,
      transport_allowance: updated.transport_allowance,
      other_allowance: updated.other_allowance,
      bonus: updated.bonus,
      overtime: updated.overtime,
      extra_class_payment: updated.extra_class_payment,
      total_earnings: updated.total_earnings,
      gross_salary: Number(((updated.base_gross_salary || 0) + (updated.total_earnings || 0)).toFixed(2)),
      professional_tax: updated.professional_tax,
      tds_monthly: updated.tds_monthly,
      pf: updated.pf,
      leave_deduction: updated.leave_deduction,
      total_deductions: updated.total_deductions,
      net_salary: updated.net_salary,
      payment_status: updated.payment_status,
    };

    return res.status(200).json({
      status: true,
      message: "Payslip updated successfully",
      data: responseData,
    });
  } catch (err) {
    console.error("Update Payslip Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deletePayslip = async (req, res) => {
  try {
    const { id } = req.params;
    const { Payslip } = req.tenantModels;

    const payslip = await Payslip.findByPk(id);
    if (!payslip) {
      return res.status(404).json({ status: false, message: "Payslip not found" });
    }

    if (Payslip.rawAttributes.deletedAt) {
      await payslip.destroy();
    } else {
      await payslip.destroy({ force: true });
    }

    return res.status(200).json({ status: true, message: "Payslip deleted successfully" });
  } catch (err) {
    console.error("Delete Payslip Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getPayslipsByStaff = async (req, res) => {
  try {
    const { staff_id } = req.params;
    const { Payslip, Staff } = req.tenantModels;

    const staff = await Staff.findByPk(staff_id, { attributes: ["id", "name"] });
    if (!staff) {
      return res.status(404).json({ status: false, message: "Staff not found" });
    }

    const payslipWhere = { staff_id };
    if (req.context.academicYearId) payslipWhere.academicYearId = req.context.academicYearId;

    const payslips = await Payslip.findAll({
      where: payslipWhere,
      include: [
        {
          model: Staff,
          as: "staff",
          attributes: ["id", "name", "email", "emp_number", "role", "status"],
        },
      ],
      order: [["year", "DESC"], ["month", "DESC"]],
    });

    const data = payslips.map((p) => ({
      id: p.id,
      staff_id: p.staff_id,
      staff_name: p.staff?.name || null,
      academicYearId: p.academicYearId,
      month: p.month,
      year: p.year,
      present_days: p.present_days,
      absent_days: p.absent_days,
      base_salary: p.base_gross_salary,
      hra: p.hra,
      transport_allowance: p.transport_allowance,
      other_allowance: p.other_allowance,
      bonus: p.bonus,
      overtime: p.overtime,
      extra_class_payment: p.extra_class_payment,
      total_earnings: p.total_earnings,
      gross_salary: Number(((p.base_gross_salary || 0) + (p.total_earnings || 0)).toFixed(2)),
      professional_tax: p.professional_tax,
      tds_monthly: p.tds_monthly,
      pf: p.pf,
      leave_deduction: p.leave_deduction,
      total_deductions: p.total_deductions,
      net_salary: p.net_salary,
      payment_status: p.payment_status,
    }));

    return res.status(200).json({
      status: true,
      message: "Payslips fetched successfully",
      count: payslips.length,
      data,
    });
  } catch (err) {
    console.error("Get Payslips By Staff Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getMonthlyPayrollSummary = async (req, res) => {
  try {
    const { month, year } = req.query;

    if (!month || !year) {
      return res.status(400).json({ status: false, message: "month and year are required" });
    }

    const { Payslip } = req.tenantModels;

    const payslips = await Payslip.findAll({
      where: {
        month: parseInt(month),
        year: parseInt(year),
      },
      attributes: [
        "staff_id",
        "base_gross_salary",
        "total_earnings",
        "total_deductions",
        "net_salary",
        "payment_status",
      ],
    });

    const totalStaff = payslips.length;
    let totalGrossSalary = 0;
    let totalDeductions = 0;
    let totalNetSalary = 0;
    let totalPaid = 0;
    let totalPending = 0;

    for (const p of payslips) {
      totalGrossSalary += p.base_gross_salary || 0;
      totalDeductions += p.total_deductions || 0;
      totalNetSalary += p.net_salary || 0;
      if (p.payment_status === "Paid") {
        totalPaid += p.net_salary || 0;
      } else {
        totalPending += p.net_salary || 0;
      }
    }

    return res.status(200).json({
      status: true,
      data: {
        total_staff: totalStaff,
        total_gross_salary: parseFloat(totalGrossSalary.toFixed(2)),
        total_deductions: parseFloat(totalDeductions.toFixed(2)),
        total_net_salary: parseFloat(totalNetSalary.toFixed(2)),
        total_paid: parseFloat(totalPaid.toFixed(2)),
        total_pending: parseFloat(totalPending.toFixed(2)),
      },
    });
  } catch (err) {
    console.error("Get Monthly Payroll Summary Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.generateBulkPayslips = async (req, res) => {
  try {
    const { month, year } = req.body;

    if (!month || !year) {
      return res.status(400).json({ status: false, message: "month and year are required" });
    }
    if (month < 1 || month > 12) {
      return res.status(400).json({ status: false, message: "Month must be between 1 and 12" });
    }

    const { Payslip, Staff, Payroll } = req.tenantModels;

    const activeStaff = await Staff.findAll({
      where: { status: "active" },
      attributes: ["id", "salary", "name"],
    });

    let generatedCount = 0;

    for (const staff of activeStaff) {
      const payroll = await Payroll.findOne({ where: { staff_id: staff.id } }) || {};

    const monthly_salary = Number(payroll.salary || staff.salary || 0);
      const hra = Number(payroll.hra || 0);
      const transport_allowance = Number(payroll.transport_allowance || 0);
      const other_allowance = Number(payroll.other_allowance || 0);
      const professional_tax = Number(payroll.professional_tax || 0);
      const tds_monthly = Number(payroll.tds_monthly || 0);
      const pf_percentage = Number(payroll.pf_percentage || 0);

      const pf = Number(((pf_percentage / 100) * monthly_salary).toFixed(2));

      const total_earnings = Number(
        (hra + transport_allowance + other_allowance).toFixed(2)
      );

      const total_deductions = Number(
        (professional_tax + tds_monthly + pf).toFixed(2)
      );

      const net_salary = Number(
        (monthly_salary + total_earnings - total_deductions).toFixed(2)
      );

      const payValues = {
        staff_id: staff.id,
        month,
        year,
        base_gross_salary: monthly_salary,
        hra,
        transport_allowance,
        other_allowance,
        professional_tax,
        tds_monthly,
        pf,
        bonus: 0,
        overtime: 0,
        extra_class_payment: 0,
        statutory_deduction: 0,
        leave_deduction: 0,
        other_deduction: 0,
        total_earnings,
        total_deductions,
        net_salary,
        payment_status: "Pending",
      };

      const existing = await Payslip.findOne({
        where: { staff_id: staff.id, month, year },
        paranoid: false,
      });

      if (existing && existing.deletedAt) {
        await existing.restore();
        await existing.update(payValues);
      } else {
        await Payslip.upsert(payValues);
      }

      generatedCount++;
    }

    return res.status(201).json({
      status: true,
      message: "Bulk payslip generation completed",
      data: {
        generated_count: generatedCount,
      },
    });
  } catch (err) {
    console.error("Generate Bulk Payslips Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getPayrollHistory = async (req, res) => {
  try {
    const { Payslip } = req.tenantModels;

    const payrollHistory = await Payslip.findAll({
      attributes: [
        "month",
        "year",
        [
          Sequelize.fn("COUNT", Sequelize.fn("DISTINCT", Sequelize.col("staff_id"))),
          "staff_count",
        ],
        [Sequelize.fn("SUM", Sequelize.col("base_gross_salary")), "gross_salary"],
        [Sequelize.fn("SUM", Sequelize.col("total_deductions")), "total_deductions"],
        [Sequelize.fn("SUM", Sequelize.col("net_salary")), "net_paid"],
        [Sequelize.fn("MAX", Sequelize.col("payment_date")), "payment_date"],
      ],
      group: ["month", "year"],
      order: [["year", "DESC"], ["month", "DESC"]],
      raw: true,
    });

    const formattedData = payrollHistory.map((item) => ({
      month: item.month,
      year: item.year,
      staff_count: Number(item.staff_count),
      gross_salary: Number(item.gross_salary || 0),
      total_deductions: Number(item.total_deductions || 0),
      net_paid: Number(item.net_paid || 0),
      payment_date: item.payment_date,
      payment_mode: "Bank Transfer",
      payment_status: "Paid",
    }));

    const summary = {
      total_records: formattedData.length,
      total_gross_salary: formattedData.reduce((sum, item) => sum + item.gross_salary, 0),
      total_deductions: formattedData.reduce((sum, item) => sum + item.total_deductions, 0),
      total_net_paid: formattedData.reduce((sum, item) => sum + item.net_paid, 0),
    };

    return res.status(200).json({
      status: true,
      message: "Payroll history fetched successfully",
      data: formattedData,
      summary,
    });
  } catch (error) {
    console.error("Payroll History Error:", error);
    return res.status(500).json({
      status: false,
      message: "Failed to fetch payroll history",
      error: error.message,
    });
  }
};

exports.getMonthlyPaidPayroll = async (req, res) => {
  try {
    let { month, academicYearId } = req.query;

    const { Payslip } = req.tenantModels;

    if (!month || !academicYearId) {
      return res.status(400).json({
        status: false,
        message: "month and academicYearId are required",
      });
    }

    const result = await Payslip.findOne({
      attributes: [
        [
          Sequelize.fn("COALESCE", Sequelize.fn("SUM", Sequelize.col("net_salary")), 0),
          "total_paid",
        ],
      ],
      where: {
        month: parseInt(month),
        academicYearId,
        payment_status: "Paid",
      },
      raw: true,
    });

    return res.status(200).json({
      status: true,
      message: "Monthly paid payroll fetched successfully",
      data: {
        month: parseInt(month),
        academicYearId,
        total_paid: Number(result?.total_paid || 0),
      },
    });
  } catch (error) {
    console.error("Monthly Paid Payroll Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

exports.downloadPayslip = async (req, res) => {
  try {
    const { id } = req.params;

    const { Payslip, Staff } = req.tenantModels;

    const payslip = await Payslip.findByPk(id, {
      include: [
        {
          model: Staff,
          as: "staff",
          attributes: ["id", "name", "email", "phone", "emp_number", "role", "salary", "department_id", "status"],
        },
      ],
    });

    if (!payslip) {
      return res.status(404).json({ status: false, message: "Payslip not found" });
    }

    const staff = payslip.staff || {};
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const monthName = monthNames[payslip.month - 1];

    const { drawHeader } = await createHeaderDrawer(req.user?.school_id);

    const doc = new PDFDocument({ margin: 40, size: "A4" });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=payslip_${staff.emp_number || staff.id}_${monthName}_${payslip.year}.pdf`);

    doc.pipe(res);

    const pageWidth = doc.page.width - 80;
    const left = 40;

    const grossSalary = Number(((payslip.base_gross_salary || 0) + (payslip.total_earnings || 0)).toFixed(2));

    // School header
    drawHeader(doc);

    // Payslip title
    doc.fontSize(16).font("Helvetica-Bold").text("PAYSLIP", left, doc.y, { align: "center", width: pageWidth });
    doc.moveDown(0.3);
    doc.fontSize(10).font("Helvetica").text(`For the period of ${monthName} ${payslip.year}`, { align: "center", width: pageWidth });
    doc.moveDown(0.8);

    // Divider
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.8);

    // Employee Details Section
    doc.fontSize(11).font("Helvetica-Bold").text("Employee Details", left);
    doc.moveDown(0.5);

    const detailsLeft = left;
    const detailsRight = left + pageWidth / 2;

    doc.fontSize(9).font("Helvetica");
    doc.text(`Employee Name: ${staff.name || "N/A"}`, detailsLeft, doc.y, { continued: true });
    doc.text(`Employee ID: ${staff.emp_number || "N/A"}`, detailsRight);

    const row1Y = doc.y;
    doc.text(`Email: ${staff.email || "N/A"}`, detailsLeft, row1Y, { continued: true });
    doc.text(`Phone: ${staff.phone || "N/A"}`, detailsRight);

    const row2Y = doc.y;
    doc.text(`Role: ${staff.role || "N/A"}`, detailsLeft, row2Y, { continued: true });
    doc.text(`Status: ${staff.status || "N/A"}`, detailsRight);

    doc.moveDown(0.5);

    // Attendance
    const attY = doc.y;
    doc.text(`Present Days: ${payslip.present_days || 0}`, detailsLeft, attY, { continued: true });
    doc.text(`Absent Days: ${payslip.absent_days || 0}`, detailsRight);

    doc.moveDown(1);

    // Divider
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.8);

    // Earnings Table
    doc.fontSize(11).font("Helvetica-Bold").text("Earnings", left);
    doc.moveDown(0.3);

    drawPayslipRow(doc, left, pageWidth, "Description", "Amount", true);
    drawPayslipRow(doc, left, pageWidth, "Base Gross Salary", Number(payslip.base_gross_salary || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "HRA", Number(payslip.hra || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Transport Allowance", Number(payslip.transport_allowance || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Other Allowance", Number(payslip.other_allowance || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Bonus", Number(payslip.bonus || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Overtime", Number(payslip.overtime || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Extra Class Payment", Number(payslip.extra_class_payment || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Total Earnings", Number(payslip.total_earnings || 0).toFixed(2), true);

    doc.moveDown(0.5);
    drawPayslipRow(doc, left, pageWidth, "Gross Salary", grossSalary.toFixed(2), true);

    doc.moveDown(1);

    // Deductions Table
    doc.fontSize(11).font("Helvetica-Bold").text("Deductions", left);
    doc.moveDown(0.3);

    drawPayslipRow(doc, left, pageWidth, "Description", "Amount", true);
    drawPayslipRow(doc, left, pageWidth, "Professional Tax", Number(payslip.professional_tax || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "TDS Monthly", Number(payslip.tds_monthly || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "PF", Number(payslip.pf || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Leave Deduction", Number(payslip.leave_deduction || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Statutory Deduction", Number(payslip.statutory_deduction || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Other Deduction", Number(payslip.other_deduction || 0).toFixed(2), false);
    drawPayslipRow(doc, left, pageWidth, "Total Deductions", Number(payslip.total_deductions || 0).toFixed(2), true);

    doc.moveDown(1.5);

    // Net Salary
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.5);

    const netY = doc.y;
    doc.fontSize(14).font("Helvetica-Bold").text("Net Salary", left, netY);
    doc.fontSize(14).font("Helvetica-Bold").text(`₹ ${Number(payslip.net_salary || 0).toFixed(2)}`, left + pageWidth - 80, netY, { width: 80, align: "right" });

    doc.moveDown(0.5);
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");

    doc.moveDown(1);

    // Payment Status
    doc.fontSize(9).font("Helvetica");
    doc.text(`Payment Status: ${payslip.payment_status || "Pending"}`, left);
    if (payslip.payment_date) {
      doc.text(`Payment Date: ${payslip.payment_date}`, left);
    }
    if (payslip.remarks) {
      doc.text(`Remarks: ${payslip.remarks}`, left);
    }

    doc.moveDown(0.5);
    doc.fontSize(8).font("Helvetica-Oblique").fillColor("#999999");
    doc.text(`Generated on: ${new Date().toLocaleString()}`, { align: "center" });

    doc.end();
  } catch (err) {
    console.error("Download Payslip Error:", err);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: "Failed to generate payslip PDF" });
    }
  }
};

function drawPayslipRow(doc, left, width, label, value, isHeader) {
  const y = doc.y;
  const col1 = left;
  const col2 = left + width - 80;

  if (isHeader) {
    doc.fontSize(9).font("Helvetica-Bold").fillColor("#FFFFFF");
    doc.rect(left, y, width, 16).fill("#2563EB");
    doc.fillColor("#FFFFFF");
    doc.text(label, col1 + 4, y + 4, { width: col2 - col1 - 8 });
    doc.text(value, col2, y + 4, { width: 76, align: "right" });
    doc.fillColor("#000000");
  } else {
    doc.fontSize(9).font("Helvetica");
    doc.text(label, col1 + 4, y + 2, { width: col2 - col1 - 8 });
    doc.text(value, col2, y + 2, { width: 76, align: "right" });
  }

  doc.moveDown(0.3);
}

