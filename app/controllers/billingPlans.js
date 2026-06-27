const { BillingPlans } = require("../model");

exports.createBilling = async (req, res) => {
  try {
    const { School, Amount, PaymentDate, PaymentMode, Description } = req.body;

    if (!School || !Amount || !PaymentDate || !PaymentMode) {
      return res.status(400).json({
        status: false,
        message: "School, amount, payment date, and payment mode are required",
      });
    }

    const billing = await BillingPlans.create({
      School, Amount, PaymentDate, PaymentMode, Description,
    });

    return res.status(201).json({
      status: true,
      message: "Billing plan created successfully",
      data: billing,
    });
  } catch (error) {
    console.error("Create Billing Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAllBillings = async (req, res) => {
  try {
    const billings = await BillingPlans.findAll({
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      data: billings,
    });
  } catch (error) {
    console.error("Get Billings Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getBillingById = async (req, res) => {
  try {
    const { id } = req.params;

    const billing = await BillingPlans.findByPk(id);
    if (!billing) {
      return res.status(404).json({
        status: false,
        message: "Billing plan not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: billing,
    });
  } catch (error) {
    console.error("Get Billing By Id Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateBilling = async (req, res) => {
  try {
    const { id } = req.params;
    const { School, Amount, PaymentDate, PaymentMode, Description } = req.body;

    const billing = await BillingPlans.findByPk(id);
    if (!billing) {
      return res.status(404).json({
        status: false,
        message: "Billing plan not found",
      });
    }

    await billing.update({
      School, Amount, PaymentDate, PaymentMode, Description,
    });

    return res.status(200).json({
      status: true,
      message: "Billing plan updated successfully",
      data: billing,
    });
  } catch (error) {
    console.error("Update Billing Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteBilling = async (req, res) => {
  try {
    const { id } = req.params;

    const billing = await BillingPlans.findByPk(id);
    if (!billing) {
      return res.status(404).json({
        status: false,
        message: "Billing plan not found",
      });
    }

    await billing.destroy();

    return res.status(200).json({
      status: true,
      message: "Billing plan deleted successfully",
    });
  } catch (error) {
    console.error("Delete Billing Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
