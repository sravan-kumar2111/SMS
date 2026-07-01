const { Op } = require("sequelize");


exports.addPayroll = async (req, res) => {
  try {
    const {
      staff_id,
      pf_percentage,
      hra,
      professional_tax,
      transport_allowance,
      tds_monthly,
      other_allowance,
      salary,
      effective_from,
      academicYearId,
    } = req.body;

    if (!staff_id) {
      return res.status(400).json({ status: false, message: "staff_id is required" });
    }

    const { Payroll, Staff } = req.tenantModels;

    const staff = await Staff.findByPk(staff_id, {
      attributes: ["id", "name", "role"],
    });

    if (!staff) {
      return res.status(404).json({ status: false, message: "Staff not found" });
    }

    const newPayroll = await Payroll.create({
      staff_id,
      pf_percentage,
      hra,
      professional_tax,
      transport_allowance,
      tds_monthly,
      other_allowance,
      salary,
      effective_from,
      academicYearId,
    });

    const base_salary = Number(salary || 0);
    const hraAmt = Number(hra || 0);
    const transportAmt = Number(transport_allowance || 0);
    const otherAmt = Number(other_allowance || 0);
    const pfAmt = Number(((Number(pf_percentage || 0) / 100) * base_salary).toFixed(2));
    const profTax = Number(professional_tax || 0);
    const tdsAmt = Number(tds_monthly || 0);

    const gross_salary = Number((base_salary + hraAmt + transportAmt + otherAmt).toFixed(2));
    const total_deduction = Number((profTax + tdsAmt + pfAmt).toFixed(2));
    const net_salary = Number((gross_salary - total_deduction).toFixed(2));

    return res.status(201).json({
      status: true,
      message: "Payroll added successfully",
      data: {
        id: newPayroll.id,
        staff_id: newPayroll.staff_id,
        staff_name: staff.name,
        role: staff.role,
        base_salary,
        pf_percentage: newPayroll.pf_percentage,
        pf_amount: pfAmt,
        hra: newPayroll.hra,
        transport_allowance: newPayroll.transport_allowance,
        other_allowance: newPayroll.other_allowance,
        professional_tax: newPayroll.professional_tax,
        tds_monthly: newPayroll.tds_monthly,
        gross_salary,
        total_deduction,
        net_salary,
        effective_from: newPayroll.effective_from,
        academicYearId: newPayroll.academicYearId,
      },
    });
  } catch (err) {
    console.error("Add Payroll Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getPayrolls = async (req, res) => {
  try {
    const { staff_id, page = 1, limit = 10 } = req.query;

    const { Payroll, Staff } = req.tenantModels;

    const where = {};
    if (staff_id) where.staff_id = staff_id;
    if (req.context.academicYearId) where.academicYearId = req.context.academicYearId;

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Payroll.findAndCountAll({
      where,
      include: [{
        model: Staff,
        as: "staff",
        attributes: ["id", "name", "role"],
        required: false,
      }],
      order: [["createdAt", "DESC"]],
      limit: Number(limit),
      offset,
      distinct: true,
    });

    const data = rows.map((p) => {
      const base_salary = Number(p.salary || 0);
      const pfAmt = Number(((Number(p.pf_percentage || 0) / 100) * base_salary).toFixed(2));
      const hraAmt = Number(p.hra || 0);
      const transportAmt = Number(p.transport_allowance || 0);
      const otherAmt = Number(p.other_allowance || 0);
      const profTax = Number(p.professional_tax || 0);
      const tdsAmt = Number(p.tds_monthly || 0);
      const gross_salary = Number((base_salary + hraAmt + transportAmt + otherAmt).toFixed(2));
      const total_deduction = Number((profTax + tdsAmt + pfAmt).toFixed(2));
      const net_salary = Number((gross_salary - total_deduction).toFixed(2));

      return {
        id: p.id,
        staff_id: p.staff_id,
        staff_name: p.staff?.name || null,
        role: p.staff?.role || null,
        base_salary,
        pf_percentage: p.pf_percentage,
        pf_amount: pfAmt,
        hra: p.hra,
        transport_allowance: p.transport_allowance,
        other_allowance: p.other_allowance,
        professional_tax: p.professional_tax,
        tds_monthly: p.tds_monthly,
        gross_salary,
        total_deduction,
        net_salary,
        salary: p.salary,
        effective_from: p.effective_from,
        academicYearId: p.academicYearId,
      };
    });

    return res.status(200).json({
      status: true,
      message: "Payrolls fetched successfully",
      totalRecords: count,
      currentPage: Number(page),
      totalPages: Math.ceil(count / Number(limit)),
      data,
    });
  } catch (err) {
    console.error("Get Payrolls Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getPayrollById = async (req, res) => {
  try {
    const { id } = req.params;

    const { Payroll, Staff } = req.tenantModels;

    const payroll = await Payroll.findByPk(id, {
      include: [{
        model: Staff,
        as: "staff",
        attributes: ["id", "name", "role"],
      }],
    });

    if (!payroll) {
      return res.status(404).json({
        status: false,
        message: "Payroll not found",
      });
    }

    const base_salary = Number(payroll.salary || 0);
    const pfAmt = Number(((Number(payroll.pf_percentage || 0) / 100) * base_salary).toFixed(2));
    const hraAmt = Number(payroll.hra || 0);
    const transportAmt = Number(payroll.transport_allowance || 0);
    const otherAmt = Number(payroll.other_allowance || 0);
    const profTax = Number(payroll.professional_tax || 0);
    const tdsAmt = Number(payroll.tds_monthly || 0);
    const gross_salary = Number((base_salary + hraAmt + transportAmt + otherAmt).toFixed(2));
    const total_deduction = Number((profTax + tdsAmt + pfAmt).toFixed(2));
    const net_salary = Number((gross_salary - total_deduction).toFixed(2));

    return res.status(200).json({
      status: true,
      message: "Payroll fetched successfully",
      data: {
        id: payroll.id,
        staff_id: payroll.staff_id,
        staff_name: payroll.staff?.name || null,
        role: payroll.staff?.role || null,
        base_salary,
        pf_percentage: payroll.pf_percentage,
        pf_amount: pfAmt,
        hra: payroll.hra,
        transport_allowance: payroll.transport_allowance,
        other_allowance: payroll.other_allowance,
        professional_tax: payroll.professional_tax,
        tds_monthly: payroll.tds_monthly,
        gross_salary,
        total_deduction,
        net_salary,
        salary: payroll.salary,
        effective_from: payroll.effective_from,
        academicYearId: payroll.academicYearId,
      },
    });
  } catch (err) {
    console.error("Get Payroll Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updatePayroll = async (req, res) => {
  try {
    const { id } = req.params;

    const { Payroll } = req.tenantModels;

    const payroll = await Payroll.findByPk(id);

    if (!payroll) {
      return res.status(404).json({
        status: false,
        message: "Payroll not found",
      });
    }

    await payroll.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Payroll updated successfully",
      data: payroll,
    });
  } catch (err) {
    console.error("Update Payroll Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deletePayroll = async (req, res) => {
  try {
    const { id } = req.params;

    const { Payroll } = req.tenantModels;

    const payroll = await Payroll.findByPk(id);

    if (!payroll) {
      return res.status(404).json({
        status: false,
        message: "Payroll not found",
      });
    }

    await payroll.destroy();

    return res.status(200).json({
      status: true,
      message: "Payroll deleted successfully",
    });
  } catch (err) {
    console.error("Delete Payroll Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.processPayroll = async (req, res) => {
  try {
    const { id } = req.params;

    const { Payroll } = req.tenantModels;

    const payroll = await Payroll.findByPk(id);

    if (!payroll) {
      return res.status(404).json({
        status: false,
        message: "Payroll not found",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Payroll processed successfully",
      data: payroll,
    });
  } catch (err) {
    console.error("Process Payroll Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
