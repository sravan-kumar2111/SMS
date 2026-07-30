const { SchoolSubscription } = require("../model");

exports.createSubscription = async (req, res) => {
  try {
    const {
      name, annualPrice, monthlyPrice, studentLimit, pilotFee, featureFlags, type, billingCycle,
    } = req.body;

    if (!name || annualPrice == null || monthlyPrice == null || studentLimit == null) {
      return res.status(400).json({
        status: false,
        message: "Name, annual price, monthly price, and student limit are required",
      });
    }

    const subscription = await SchoolSubscription.create({
      name,
      annualPrice,
      monthlyPrice,
      studentLimit,
      pilotFee: pilotFee || 0,
      type: type || "subscription",
      billingCycle: billingCycle || "MONTHLY",
      featureFlags: featureFlags || {
        attendance: false,
        feeManagement: false,
        reports: false,
        broadcast: false,
        admission: false,
        parentApp: false,
        onlinePayment: false,
      },
    });

    return res.status(201).json({
      status: true,
      message: "School subscription created successfully",
      data: subscription,
    });
  } catch (error) {
    console.error("Create Subscription Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAllSubscriptions = async (req, res) => {
  try {
    const subscriptions = await SchoolSubscription.findAll({
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      data: subscriptions,
    });
  } catch (error) {
    console.error("Get Subscriptions Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getSubscriptionById = async (req, res) => {
  try {
    const { id } = req.params;

    const subscription = await SchoolSubscription.findByPk(id);
    if (!subscription) {
      return res.status(404).json({
        status: false,
        message: "Subscription not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: subscription,
    });
  } catch (error) {
    console.error("Get Subscription By Id Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateSubscription = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name, annualPrice, monthlyPrice, studentLimit, pilotFee, featureFlags, type, billingCycle,
    } = req.body;

    const subscription = await SchoolSubscription.findByPk(id);
    if (!subscription) {
      return res.status(404).json({
        status: false,
        message: "Subscription not found",
      });
    }

    const updateData = {};
    if (name != null) updateData.name = name;
    if (annualPrice != null) updateData.annualPrice = annualPrice;
    if (monthlyPrice != null) updateData.monthlyPrice = monthlyPrice;
    if (studentLimit != null) updateData.studentLimit = studentLimit;
    if (pilotFee != null) updateData.pilotFee = pilotFee;
    if (type != null) updateData.type = type;
    if (billingCycle != null) updateData.billingCycle = billingCycle;
    if (featureFlags != null) updateData.featureFlags = featureFlags;

    await subscription.update(updateData);

    return res.status(200).json({
      status: true,
      message: "Subscription updated successfully",
      data: subscription,
    });
  } catch (error) {
    console.error("Update Subscription Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteSubscription = async (req, res) => {
  try {
    const { id } = req.params;

    const subscription = await SchoolSubscription.findByPk(id);
    if (!subscription) {
      return res.status(404).json({
        status: false,
        message: "Subscription not found",
      });
    }

    await subscription.destroy();

    return res.status(200).json({
      status: true,
      message: "Subscription deleted successfully",
    });
  } catch (error) {
    console.error("Delete Subscription Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
