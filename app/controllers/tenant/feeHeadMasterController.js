const { Op } = require("sequelize");

exports.createFeeHead = async (req, res) => {
  try {
    const { feeName, displayOrder, description, status } = req.body;

    if (!feeName) {
      return res.status(400).json({ status: false, message: "feeName is required" });
    }

    const { FeeHeadMaster } = req.tenantModels;

    const existing = await FeeHeadMaster.findOne({
      where: { feeName: { [Op.iLike]: feeName.trim() } },
      attributes: ["id"],
    });
    if (existing) {
      return res.status(409).json({ status: false, message: "Fee head with this name already exists" });
    }

    const head = await FeeHeadMaster.create({ feeName, displayOrder, description, status: status?.toUpperCase() });

    return res.status(201).json({ status: true, message: "Fee head created successfully", data: head });
  } catch (err) {
    console.error("Create FeeHeadMaster Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllFeeHeads = async (req, res) => {
  try {
    const { FeeHeadMaster } = req.tenantModels;

    const heads = await FeeHeadMaster.findAll({ order: [["displayOrder", "ASC"]] });

    return res.status(200).json({ status: true, count: heads.length, data: heads });
  } catch (err) {
    console.error("Get All FeeHeadMasters Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getFeeHeadById = async (req, res) => {
  try {
    const { id } = req.params;
    const { FeeHeadMaster } = req.tenantModels;

    const head = await FeeHeadMaster.findByPk(id);

    if (!head) {
      return res.status(404).json({ status: false, message: "Fee head not found" });
    }

    return res.status(200).json({ status: true, data: head });
  } catch (err) {
    console.error("Get FeeHeadMaster By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateFeeHead = async (req, res) => {
  try {
    const { id } = req.params;
    const { feeName, displayOrder, description, status } = req.body;

    const { FeeHeadMaster } = req.tenantModels;

    const head = await FeeHeadMaster.findByPk(id);

    if (!head) {
      return res.status(404).json({ status: false, message: "Fee head not found" });
    }

    await head.update({
      feeName: feeName || head.feeName,
      displayOrder: displayOrder !== undefined ? displayOrder : head.displayOrder,
      description: description !== undefined ? description : head.description,
      status: status || head.status,
    });

    return res.status(200).json({ status: true, message: "Fee head updated successfully", data: head });
  } catch (err) {
    console.error("Update FeeHeadMaster Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteFeeHead = async (req, res) => {
  try {
    const { id } = req.params;
    const { FeeHeadMaster, FeeStructure } = req.tenantModels;

    const linked = await FeeStructure.findOne({ where: { feeHeadId: id }, attributes: ["id"] });
    if (linked) {
      return res.status(400).json({ status: false, message: "Cannot delete fee head linked to fee structures" });
    }

    const head = await FeeHeadMaster.findByPk(id);

    if (!head) {
      return res.status(404).json({ status: false, message: "Fee head not found" });
    }

    await head.destroy();

    return res.status(200).json({ status: true, message: "Fee head deleted successfully" });
  } catch (err) {
    console.error("Delete FeeHeadMaster Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};
