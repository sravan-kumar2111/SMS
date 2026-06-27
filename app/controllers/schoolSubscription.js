const { SchoolSubscription } = require("../model");

exports.createSubscription = async (req, res) => {
  try {
    const {
      Name, Number, City, Email, State, Board, Pincode,
      Establishedyear, Address, Whatsappnumber, Chooseplan,
      Billingcycle, Paymentmod, Gstnumber,
    } = req.body;

    if (!Name || !Number || !Email || !Chooseplan || !Billingcycle || !Paymentmod) {
      return res.status(400).json({
        status: false,
        message: "Name, number, email, plan, billing cycle, and payment mode are required",
      });
    }

    const existing = await SchoolSubscription.findOne({ where: { Email } });
    if (existing) {
      return res.status(400).json({
        status: false,
        message: "A subscription with this email already exists",
      });
    }

    const subscription = await SchoolSubscription.create({
      Name, Number, City, Email, State, Board, Pincode,
      Establishedyear, Address, Whatsappnumber, Chooseplan,
      Billingcycle, Paymentmod, Gstnumber,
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
      Name, Number, City, Email, State, Board, Pincode,
      Establishedyear, Address, Whatsappnumber, Chooseplan,
      Billingcycle, Paymentmod, Gstnumber, Status,
    } = req.body;

    const subscription = await SchoolSubscription.findByPk(id);
    if (!subscription) {
      return res.status(404).json({
        status: false,
        message: "Subscription not found",
      });
    }

    if (Email && Email !== subscription.Email) {
      const existing = await SchoolSubscription.findOne({ where: { Email } });
      if (existing) {
        return res.status(400).json({
          status: false,
          message: "Email already in use by another subscription",
        });
      }
    }

    await subscription.update({
      Name, Number, City, Email, State, Board, Pincode,
      Establishedyear, Address, Whatsappnumber, Chooseplan,
      Billingcycle, Paymentmod, Gstnumber, Status,
    });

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
