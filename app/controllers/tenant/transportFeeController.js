exports.createTransportFee = async (req, res) => {
  try {
    const {
      feehead_id, slab_name, from_km, to_km, student_id,
      section_id, class_id, monthly_fee, annual_fee, academicYearId,
    } = req.body;

    if (!feehead_id || !slab_name || !student_id || !section_id || !class_id) {
      return res.status(400).json({
        status: false,
        message: "feehead_id, slab_name, student_id, section_id, and class_id are required",
      });
    }

    const { TransportFee, FeeHeadMaster, Student, Section, Class } = req.tenantModels;

    const [feeHead, student, section, cls] = await Promise.all([
      FeeHeadMaster.findByPk(feehead_id, { attributes: ["id"] }),
      Student.findByPk(student_id, { attributes: ["id"] }),
      Section.findByPk(section_id, { attributes: ["id"] }),
      Class.findByPk(class_id, { attributes: ["id"] }),
    ]);

    if (!feeHead) return res.status(404).json({ status: false, message: "Fee head not found" });
    if (!student) return res.status(404).json({ status: false, message: "Student not found" });
    if (!section) return res.status(404).json({ status: false, message: "Section not found" });
    if (!cls) return res.status(404).json({ status: false, message: "Class not found" });

    const existing = await TransportFee.findOne({ where: { student_id, feehead_id } });
    if (existing) {
      return res.status(409).json({ status: false, message: "Transport fee already exists for this student and fee head" });
    }

    const transportFee = await TransportFee.create({
      feehead_id, slab_name, from_km, to_km, student_id,
      section_id, class_id, monthly_fee, annual_fee, academicYearId,
    });

    return res.status(201).json({
      status: true,
      message: "Transport fee created successfully",
      data: {
        id: transportFee.id,
        feehead_id: transportFee.feehead_id,
        slab_name: transportFee.slab_name,
        from_km: transportFee.from_km,
        to_km: transportFee.to_km,
        student_id: transportFee.student_id,
        section_id: transportFee.section_id,
        class_id: transportFee.class_id,
        monthly_fee: transportFee.monthly_fee,
        annual_fee: transportFee.annual_fee,
        academicYearId: transportFee.academicYearId,
      },
    });
  } catch (err) {
    console.error("Create Transport Fee Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllTransportFees = async (req, res) => {
  try {
    const { TransportFee, FeeHeadMaster, Student, Section, Class } = req.tenantModels;

    const academicYearId = req.query.academicYearId || req.context.academicYearId;
    const where = {};
    if (academicYearId) where.academicYearId = academicYearId;

    const transportFees = await TransportFee.findAll({ where, order: [["createdAt", "DESC"]] });

    const data = await Promise.all(
      transportFees.map(async (t) => {
        const [feeHead, student, section, cls] = await Promise.all([
          FeeHeadMaster.findByPk(t.feehead_id, { attributes: ["feeName"] }),
          Student.findByPk(t.student_id, { attributes: ["first_name", "last_name"] }),
          Section.findByPk(t.section_id, { attributes: ["sectionName"] }),
          Class.findByPk(t.class_id, { attributes: ["class_name"] }),
        ]);

        return {
          id: t.id,
          feehead_id: t.feehead_id,
          slab_name: t.slab_name,
          from_km: t.from_km,
          to_km: t.to_km,
          student_id: t.student_id,
          section_id: t.section_id,
          class_id: t.class_id,
          monthly_fee: t.monthly_fee,
          annual_fee: t.annual_fee,
          academicYearId: t.academicYearId,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
          feeHeadName: feeHead?.feeName || null,
          studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
          sectionName: section?.sectionName || null,
          className: cls?.class_name || null,
        };
      })
    );

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get All Transport Fees Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTransportFeeById = async (req, res) => {
  try {
    const { id } = req.params;
    const { TransportFee, FeeHeadMaster, Student, Section, Class } = req.tenantModels;

    const transportFee = await TransportFee.findByPk(id);
    if (!transportFee) {
      return res.status(404).json({ status: false, message: "Transport fee not found" });
    }

    const [feeHead, student, section, cls] = await Promise.all([
      FeeHeadMaster.findByPk(transportFee.feehead_id, { attributes: ["feeName"] }),
      Student.findByPk(transportFee.student_id, { attributes: ["first_name", "last_name"] }),
      Section.findByPk(transportFee.section_id, { attributes: ["sectionName"] }),
      Class.findByPk(transportFee.class_id, { attributes: ["class_name"] }),
    ]);

    return res.status(200).json({
      status: true,
      data: {
        id: transportFee.id,
        feehead_id: transportFee.feehead_id,
        slab_name: transportFee.slab_name,
        from_km: transportFee.from_km,
        to_km: transportFee.to_km,
        student_id: transportFee.student_id,
        section_id: transportFee.section_id,
        class_id: transportFee.class_id,
        monthly_fee: transportFee.monthly_fee,
        annual_fee: transportFee.annual_fee,
        academicYearId: transportFee.academicYearId,
        createdAt: transportFee.createdAt,
        updatedAt: transportFee.updatedAt,
        feeHeadName: feeHead?.feeName || null,
        studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
        sectionName: section?.sectionName || null,
        className: cls?.class_name || null,
      },
    });
  } catch (err) {
    console.error("Get Transport Fee By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTransportFeesByStudent = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { TransportFee, FeeHeadMaster, Section, Class } = req.tenantModels;

    const transportFees = await TransportFee.findAll({
      where: { student_id: studentId },
      order: [["createdAt", "DESC"]],
    });

    const data = await Promise.all(
      transportFees.map(async (t) => {
        const [feeHead, section, cls] = await Promise.all([
          FeeHeadMaster.findByPk(t.feehead_id, { attributes: ["feeName"] }),
          Section.findByPk(t.section_id, { attributes: ["sectionName"] }),
          Class.findByPk(t.class_id, { attributes: ["class_name"] }),
        ]);

        return {
          id: t.id,
          feehead_id: t.feehead_id,
          slab_name: t.slab_name,
          from_km: t.from_km,
          to_km: t.to_km,
          student_id: t.student_id,
          section_id: t.section_id,
          class_id: t.class_id,
          monthly_fee: t.monthly_fee,
          annual_fee: t.annual_fee,
          academicYearId: t.academicYearId,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
          feeHeadName: feeHead?.feeName || null,
          sectionName: section?.sectionName || null,
          className: cls?.class_name || null,
        };
      })
    );

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get Transport Fees By Student Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateTransportFee = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      feehead_id, slab_name, from_km, to_km, student_id,
      section_id, class_id, monthly_fee, annual_fee, academicYearId,
    } = req.body;

    const { TransportFee } = req.tenantModels;

    const transportFee = await TransportFee.findByPk(id);
    if (!transportFee) {
      return res.status(404).json({ status: false, message: "Transport fee not found" });
    }

    await transportFee.update({
      feehead_id, slab_name, from_km, to_km, student_id,
      section_id, class_id, monthly_fee, annual_fee, academicYearId,
    });

    return res.status(200).json({
      status: true,
      message: "Transport fee updated successfully",
      data: {
        id: transportFee.id,
        feehead_id: transportFee.feehead_id,
        slab_name: transportFee.slab_name,
        from_km: transportFee.from_km,
        to_km: transportFee.to_km,
        student_id: transportFee.student_id,
        section_id: transportFee.section_id,
        class_id: transportFee.class_id,
        monthly_fee: transportFee.monthly_fee,
        annual_fee: transportFee.annual_fee,
        academicYearId: transportFee.academicYearId,
      },
    });
  } catch (err) {
    console.error("Update Transport Fee Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteTransportFee = async (req, res) => {
  try {
    const { id } = req.params;
    const { TransportFee } = req.tenantModels;

    const transportFee = await TransportFee.findByPk(id);
    if (!transportFee) {
      return res.status(404).json({ status: false, message: "Transport fee not found" });
    }

    await transportFee.destroy();

    return res.status(200).json({ status: true, message: "Transport fee deleted successfully" });
  } catch (err) {
    console.error("Delete Transport Fee Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};
