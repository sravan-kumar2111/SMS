const { Op } = require("sequelize");
const { Roles } = require("../../model");
const XLSX = require("xlsx");
const fs = require("fs");

exports.getStaffStats = async (req, res) => {
  try {
    const school_id = req.user.school_id;

    const { Staff, Leave } = req.tenantModels;

    const [totalStaff, teacherCount, nonTeachingCount, pendingLeaves] = await Promise.all([
      Staff.count({ where: { school_id } }),
      Staff.count({
        where: {
          school_id,
          role: { [Op.iLike]: "%teacher%" },
        },
      }),
      Staff.count({
        where: {
          school_id,
          role: { [Op.notILike]: "%teacher%" },
        },
      }),
      Leave.count({
        where: { status: "pending" },
      }),
    ]);

    return res.status(200).json({
      status: true,
      data: {
        totalStaff,
        teacherCount,
        nonTeachingCount,
        pendingLeaves,
      },
    });
  } catch (err) {
    console.error("Get Staff Stats Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.addStaff = async (req, res) => {
  try {
    let {
      school_id,
      name,
      role,
      phone,
      email,
      qualification,
      date_of_birth,
      salary,
      date_of_join,
      academicYearId,
      emp_number,
      school_code,
      department_id,
    } = req.body;

    school_id = school_id || req.user.school_id;

    if (!name) {
      return res.status(400).json({ status: false, message: "name is required" });
    }
    if (!phone) {
      return res.status(400).json({ status: false, message: "phone is required" });
    }
    if (!school_code) {
      return res.status(400).json({ status: false, message: "school_code is required" });
    }
    if (!emp_number) {
      return res.status(400).json({ status: false, message: "emp_number is required" });
    }

    const { Staff } = req.tenantModels;

    const existingEmp = await Staff.findOne({ where: { emp_number } });
    if (existingEmp) {
      return res.status(400).json({
        status: false,
        message: "Staff with this employee number already exists",
      });
    }

    if (email) {
      const existingEmail = await Staff.findOne({ where: { email } });
      if (existingEmail) {
        return res.status(400).json({
          status: false,
          message: "Staff with this email already exists",
        });
      }
    }

    const newStaff = await Staff.create({
      school_id,
      name,
      role: role || "Staff",
      phone,
      email,
      qualification,
      date_of_birth,
      salary,
      date_of_join,
      academicYearId,
      emp_number,
      school_code,
      department_id,
      status: "inactive",
    });

    return res.status(201).json({
      status: true,
      message: "Staff added successfully",
      data: newStaff,
    });
  } catch (err) {
    console.error("Add Staff Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.addStaffBulk = async (req, res) => {
  try {
    let { school_id, staff } = req.body || {};

    if (!school_id) {
      if (!req.user || !req.user.school_id) {
        return res.status(401).json({ status: false, message: "school_id missing in token or request" });
      }
      school_id = req.user.school_id;
    }

    const { Staff } = req.tenantModels;

    let staffList = [];

    if (req.file) {
      const filePath = req.file.path;
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

      fs.unlinkSync(filePath);

      const excelStaff = data
        .filter(row => row.name && row.phone && row.emp_number && row.school_code)
        .map(row => ({
          school_id,
          name: String(row.name || "").trim(),
          phone: String(row.phone || "").trim(),
          email: row.email ? String(row.email).trim() : null,
          role: row.role ? String(row.role).trim() : "Staff",
          qualification: row.qualification ? String(row.qualification).trim() : null,
          salary: row.salary ? Number(row.salary) : null,
          date_of_birth: row.date_of_birth || null,
          date_of_join: row.date_of_join || null,
          emp_number: String(row.emp_number).trim(),
          school_code: String(row.school_code).trim(),
          academicYearId: row.academicYearId || null,
          department_id: row.department_id || null,
          status: "inactive",
        }));

      staffList.push(...excelStaff);
    }

    if (Array.isArray(staff)) {
      const manualStaff = staff
        .filter(s => s.name && s.phone && s.emp_number && s.school_code)
        .map(s => ({
          school_id,
          name: s.name.trim(),
          phone: s.phone.trim(),
          email: s.email?.trim() || null,
          role: s.role?.trim() || "Staff",
          qualification: s.qualification?.trim() || null,
          salary: s.salary ? Number(s.salary) : null,
          date_of_birth: s.date_of_birth || null,
          date_of_join: s.date_of_join || null,
          emp_number: s.emp_number.trim(),
          school_code: s.school_code.trim(),
          academicYearId: s.academicYearId || null,
          department_id: s.department_id || null,
          status: "inactive",
        }));

      staffList.push(...manualStaff);
    }

    if (!staffList.length) {
      return res.status(400).json({ status: false, message: "No valid staff data provided. Each row needs name, phone, emp_number, and school_code." });
    }

    const totalBeforeDedup = staffList.length;

    const seen = new Set();
    staffList = staffList.filter(s => {
      const key = `${s.school_id}|${s.emp_number}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const skippedInBatch = totalBeforeDedup - staffList.length;

    const existingRecords = await Staff.findAll({
      attributes: ["emp_number"],
      where: { emp_number: { [Op.in]: staffList.map(s => s.emp_number) } },
      raw: true,
    });

    const existingEmpNumbers = new Set(existingRecords.map(r => r.emp_number));

    const newStaff = staffList.filter(s => !existingEmpNumbers.has(s.emp_number));

    const skippedInDb = staffList.length - newStaff.length;
    const totalSkipped = skippedInBatch + skippedInDb;

    if (!newStaff.length) {
      return res.status(200).json({ status: true, message: `All ${totalSkipped} staff record(s) already exist.`, inserted: 0, skipped: totalSkipped });
    }

    const createdStaff = await Staff.bulkCreate(newStaff);

    return res.status(201).json({
      status: true,
      message: `${createdStaff.length} staff record(s) added successfully.`,
      inserted: createdStaff.length,
      skipped: totalSkipped,
      data: createdStaff,
    });
  } catch (err) {
    console.error("Bulk Add Staff Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// exports.getStaff = async (req, res) => {
//   try {
//     const { filter, search } = req.query;
//     const school_id = req.user.school_id;

//     const { Staff, Leave } = req.tenantModels;

//     const where = { school_id };

//     if (filter === "teachers") {
//       where.role = {
//         [Op.iLike]: "%teacher%",
//       };
//     } else if (filter === "non-teaching") {
//       where.role = {
//         [Op.notILike]: "%teacher%",
//       };
//     } else if (filter === "leave-request") {
//       const staffWithPendingLeaves = await Leave.findAll({
//         attributes: ["staff_id"],
//         where: { status: "pending" },
//         group: ["staff_id"],
//       });
//       const staffIds = staffWithPendingLeaves.map((l) => l.staff_id);
//       where.id = { [Op.in]: staffIds };
//     }

//     if (search) {
//       where[Op.or] = [
//         { name: { [Op.iLike]: `%${search}%` } },
//         { phone: { [Op.iLike]: `%${search}%` } },
//         { email: { [Op.iLike]: `%${search}%` } },
//         { emp_number: { [Op.iLike]: `%${search}%` } },
//       ];
//     }

//     const staffList = await Staff.findAll({
//       where,
//       order: [["createdAt", "DESC"]],
//     });

//     const staffData = await Promise.all(
//       staffList.map(async (staff) => {
//         const approvedLeaves = await Leave.findAll({
//           attributes: ["total_days", "status"],
//           where: { staff_id: staff.id },
//         });

//         const leavesTaken = approvedLeaves
//           .filter((l) => l.status === "approved")
//           .reduce((sum, l) => sum + l.total_days, 0);

//         const leavesPending = approvedLeaves
//           .filter((l) => l.status === "pending")
//           .reduce((sum, l) => sum + l.total_days, 0);

//         const totalLeaveEntitlement = 20;
//         const leavesBalance = totalLeaveEntitlement - leavesTaken;

//         return {
//           id: staff.id,
//           name: staff.name,
//           phone: staff.phone,
//           email: staff.email,
//           role: staff.role,
//           qualification: staff.qualification,
//           salary: staff.salary,
//           date_of_birth: staff.date_of_birth,
//           date_of_join: staff.date_of_join,
//           academicYearId: staff.academicYearId,
//           emp_number: staff.emp_number,
//           status: staff.status,
//           leavesBalance,
//           leavesTaken,
//           leavesPending,
//         };
//       })
//     );

//     return res.status(200).json({
//       status: true,
//       count: staffData.length,
//       data: staffData,
//     });
//   } catch (err) {
//     console.error("Get Staff Error:", err);
//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//     });
//   }
// };
exports.getStaff = async (req, res) => {
  try {
    const { role, search } = req.query;
    const school_id = req.user.school_id;

    const { Staff, Leave, Subject, Class, Section } = req.tenantModels;

    const where = {
      school_id,
    };

    if (role) {
      where.role = {
        [Op.iLike]: `%${role}%`,
      };
    }

    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { phone: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
        { emp_number: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const staffList = await Staff.findAll({
      where,
      order: [["createdAt", "DESC"]],
      include: [
        {
          association: "department",
          attributes: ["id", "departmentName"],
        },
      ],
    });

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const roleIds = staffList
      .map((s) => s.role)
      .filter((r) => r && uuidRegex.test(r));

    const roleMap = {};
    if (roleIds.length > 0) {
      const roles = await Roles.findAll({
        where: { id: roleIds },
        attributes: ["id", "name"],
        raw: true,
      });
      for (const role of roles) {
        roleMap[role.id] = role.name;
      }
    }

    const staffData = await Promise.all(
      staffList.map(async (staff) => {
        const leaves = await Leave.findAll({
          attributes: ["total_days", "status"],
          where: { staff_id: staff.id },
        });

        const leavesTaken = leaves
          .filter((l) => l.status === "approved")
          .reduce((sum, l) => sum + Number(l.total_days), 0);

        const leavesPending = leaves
          .filter((l) => l.status === "pending")
          .reduce((sum, l) => sum + Number(l.total_days), 0);

        const totalLeaveEntitlement = 20;
        const leavesBalance = totalLeaveEntitlement - leavesTaken;

        const resolvedRole = roleMap[staff.role] || staff.role;
        const isTeacher = resolvedRole.toLowerCase().includes("teacher");

        let assigned_classes_subjects = [];
        if (isTeacher) {
          const subjects = await Subject.findAll({
            where: { teacher_id: staff.id },
            include: [
              { model: Class, as: "class", attributes: ["id", "class_name"] },
              { model: Section, as: "section", attributes: ["id", "sectionName"] },
            ],
          });
          assigned_classes_subjects = subjects.map((s) => ({
            class_id: s.class_id,
            class_name: s.class?.class_name || null,
            section_id: s.sectionid,
            section_name: s.section?.sectionName || null,
            subject_id: s.id,
            subject_name: s.subject_name,
          }));
        }

        return {
          id: staff.id,
          name: staff.name,
          phone: staff.phone,
          email: staff.email,
          role: resolvedRole,
          qualification: staff.qualification,
          salary: staff.salary,
          emp_number: staff.emp_number,
          date_of_birth: staff.date_of_birth,
          date_of_join: staff.date_of_join,
          status: staff.status,
          department: staff.department,
          leavesTaken,
          leavesPending,
          leavesBalance,
          assigned_classes_subjects,
        };
      })
    );

    return res.status(200).json({
      status: true,
      count: staffData.length,
      data: staffData,
    });
  } catch (err) {
    console.error("Get Staff Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
exports.getStaffById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    const { Staff, Leave, Subject, Class, Section } = req.tenantModels;

     const staff = await Staff.findOne({
       where: { id, school_id },
       include: [
         {
           association: "department",
           attributes: ["id", "departmentName"],
         },
       ],
     });

     if (!staff) {
       return res.status(404).json({
         status: false,
         message: "Staff not found",
       });
     }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let roleName = staff.role;
    if (uuidRegex.test(staff.role)) {
      const roleRecord = await Roles.findByPk(staff.role, { attributes: ["name"], raw: true });
      if (roleRecord) {
        roleName = roleRecord.name;
      }
    }

    const leaves = await Leave.findAll({
      attributes: ["total_days", "status"],
      where: { staff_id: staff.id },
    });

    const leavesTaken = leaves
      .filter((l) => l.status === "approved")
      .reduce((sum, l) => sum + Number(l.total_days), 0);

    const leavesPending = leaves
      .filter((l) => l.status === "pending")
      .reduce((sum, l) => sum + Number(l.total_days), 0);

    const totalLeaveEntitlement = 20;
    const leavesBalance = totalLeaveEntitlement - leavesTaken;

    let assigned_classes_subjects = [];
    if (roleName.toLowerCase().includes("teacher")) {
      const subjects = await Subject.findAll({
        where: { teacher_id: staff.id },
        include: [
          { model: Class, as: "class", attributes: ["id", "class_name"] },
          { model: Section, as: "section", attributes: ["id", "sectionName"] },
        ],
      });
      assigned_classes_subjects = subjects.map((s) => ({
        class_id: s.class_id,
        class_name: s.class?.class_name || null,
        section_id: s.sectionid,
        section_name: s.section?.sectionName || null,
        subject_id: s.id,
        subject_name: s.subject_name,
      }));
    }

    return res.status(200).json({
      status: true,
      data: {
        id: staff.id,
        name: staff.name,
        phone: staff.phone,
        email: staff.email,
        role: roleName,
        qualification: staff.qualification,
        salary: staff.salary,
        emp_number: staff.emp_number,
        date_of_birth: staff.date_of_birth,
        date_of_join: staff.date_of_join,
        status: staff.status,
        department: staff.department,
        leavesTaken,
        leavesPending,
        leavesBalance,
        assigned_classes_subjects,
      },
    });
  } catch (err) {
    console.error("Get Staff Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStaffDetailsById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    const { Staff, Leave, Subject, Class, Section } = req.tenantModels;

    const staff = await Staff.findOne({
      where: { id, school_id },
      include: [
        {
          association: "department",
          attributes: ["id", "departmentName"],
        },
      ],
    });

    if (!staff) {
      return res.status(404).json({
        status: false,
        message: "Staff not found",
      });
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let roleName = staff.role;
    if (uuidRegex.test(staff.role)) {
      const roleRecord = await Roles.findByPk(staff.role, { attributes: ["name"], raw: true });
      if (roleRecord) {
        roleName = roleRecord.name;
      }
    }

    const leaves = await Leave.findAll({
      attributes: ["total_days", "status"],
      where: { staff_id: staff.id },
    });

    const leavesTaken = leaves
      .filter((l) => l.status === "approved")
      .reduce((sum, l) => sum + Number(l.total_days), 0);

    const leavesPending = leaves
      .filter((l) => l.status === "pending")
      .reduce((sum, l) => sum + Number(l.total_days), 0);

    const totalLeaveEntitlement = 20;
    const leavesBalance = totalLeaveEntitlement - leavesTaken;

    const isTeacher = roleName.toLowerCase().includes("teacher");

    let assigned_classes_subjects = [];

    if (isTeacher) {
      const subjects = await Subject.findAll({
        where: { teacher_id: staff.id },
        include: [
          {
            model: Class,
            as: "class",
            attributes: ["id", "class_name"],
          },
          {
            model: Section,
            as: "section",
            attributes: ["id", "sectionName"],
          },
        ],
      });

      assigned_classes_subjects = subjects.map((s) => ({
        class_id: s.class_id,
        class_name: s.class?.class_name || null,
        section_id: s.sectionid,
        section_name: s.section?.sectionName || null,
        subject_id: s.id,
        subject_name: s.subject_name,
      }));
    }

    return res.status(200).json({
      status: true,
      data: {
        id: staff.id,
        name: staff.name,
        phone: staff.phone,
        email: staff.email,
        role: roleName,
        qualification: staff.qualification,
        salary: staff.salary,
        emp_number: staff.emp_number,
        date_of_birth: staff.date_of_birth,
        date_of_join: staff.date_of_join,
        status: staff.status,
        department: staff.department,
        leavesTaken,
        leavesPending,
        leavesBalance,
        assigned_classes_subjects,
      },
    });
  } catch (err) {
    console.error("Get Staff Details By Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateStaff = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    const { Staff } = req.tenantModels;

    const staff = await Staff.findOne({ where: { id, school_id } });

    if (!staff) {
      return res.status(404).json({
        status: false,
        message: "Staff not found",
      });
    }

    if (req.body.emp_number && req.body.emp_number !== staff.emp_number) {
      const existingEmp = await Staff.findOne({ where: { emp_number: req.body.emp_number } });
      if (existingEmp) {
        return res.status(400).json({
          status: false,
          message: "Staff with this employee number already exists",
        });
      }
    }

    if (req.body.email && req.body.email !== staff.email) {
      const existing = await Staff.findOne({ where: { email: req.body.email } });
      if (existing) {
        return res.status(400).json({
          status: false,
          message: "Staff with this email already exists",
        });
      }
    }

    await staff.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Staff updated successfully",
      data: staff,
    });
  } catch (err) {
    console.error("Update Staff Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStaffLoginStatus = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const { Staff } = req.tenantModels;

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit) || 10));
    const offset = (page - 1) * limit;
    const { search } = req.query;

    const where = { school_id };

    if (search) {
      where[Op.or] = [
        { name:  { [Op.iLike]: `%${search}%` } },
        { phone: { [Op.iLike]: `%${search}%` } },
        { role:  { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { count, rows } = await Staff.findAndCountAll({
      where,
      attributes: ["id", "name", "phone", "role", "last_login", "status"],
      order: [["name", "ASC"]],
      limit,
      offset,
    });

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const roleIds = rows
      .map((s) => s.role)
      .filter((r) => r && uuidRegex.test(r));

    const roleMap = {};
    if (roleIds.length > 0) {
      const roles = await Roles.findAll({
        where: { id: roleIds },
        attributes: ["id", "name"],
        raw: true,
      });
      for (const role of roles) {
        roleMap[role.id] = role.name;
      }
    }

    const allRoles = await Roles.findAll({ attributes: ["id", "name"], raw: true });

    const data = rows.map((staff) => {
      let resolvedRole = roleMap[staff.role] || staff.role;
      if (!roleMap[staff.role] && !uuidRegex.test(staff.role)) {
        const lowerUserRole = staff.role.toLowerCase();
        for (const r of allRoles) {
          if (lowerUserRole.includes(r.name.toLowerCase())) {
            resolvedRole = r.name;
            break;
          }
        }
      }
      return {
        staff_id: staff.id,
        staff_name: staff.name,
        mobile_number: staff.phone,
        role: resolvedRole,
        last_login: staff.last_login || null,
        status: staff.status === "active" ? "Active" : "Inactive",
        action: { view: true, edit: true, delete: true },
      };
    });

    return res.status(200).json({
      status: true,
      message: "Staff login status fetched successfully",
      total_records: count,
      total_pages: Math.ceil(count / limit),
      current_page: page,
      data,
    });
  } catch (err) {
    console.error("Get Staff Login Status Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteStaff = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    const { Staff } = req.tenantModels;

    const staff = await Staff.findOne({ where: { id, school_id } });

    if (!staff) {
      return res.status(404).json({
        status: false,
        message: "Staff not found",
      });
    }

    await staff.update({ status: "inactive" });

    return res.status(200).json({
      status: true,
      message: "Staff deactivated successfully",
    });
  } catch (err) {
    console.error("Delete Staff Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
