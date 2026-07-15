exports.registerDeviceToken = async (req, res) => {
  try {
    const { user_id, user_type, fcm_token, device_type, device_name } = req.body;

    if (!user_id || !user_type || !fcm_token || !device_type) {
      return res.status(400).json({
        status: false,
        message: "user_id, user_type, fcm_token, and device_type are required",
      });
    }

    const validUserTypes = ["student", "staff", "parent"];
    if (!validUserTypes.includes(user_type)) {
      return res.status(400).json({ status: false, message: "Invalid user type" });
    }

    const validDeviceTypes = ["android", "ios", "web"];
    if (!validDeviceTypes.includes(device_type)) {
      return res.status(400).json({ status: false, message: "Invalid device type" });
    }

    const { DeviceToken } = req.tenantModels;

    const [token, created] = await DeviceToken.findOrCreate({
      where: { fcm_token },
      defaults: {
        user_id,
        user_type,
        fcm_token,
        device_type,
        device_name: device_name || null,
        is_active: true,
        last_used_at: new Date(),
      },
    });

    if (!created) {
      await token.update({
        user_id,
        user_type,
        device_type,
        device_name: device_name || token.device_name,
        is_active: true,
        last_used_at: new Date(),
      });
    }

    return res.status(200).json({
      status: true,
      message: created ? "Device token registered" : "Device token updated",
      data: token,
    });
  } catch (err) {
    console.error("Register Device Token Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.removeDeviceToken = async (req, res) => {
  try {
    const { fcm_token } = req.body;

    if (!fcm_token) {
      return res.status(400).json({ status: false, message: "fcm_token is required" });
    }

    const { DeviceToken } = req.tenantModels;
    const token = await DeviceToken.findOne({ where: { fcm_token } });

    if (!token) {
      return res.status(404).json({ status: false, message: "Device token not found" });
    }

    await token.update({ is_active: false });

    return res.status(200).json({ status: true, message: "Device token deactivated" });
  } catch (err) {
    console.error("Remove Device Token Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getDeviceTokensByUser = async (req, res) => {
  try {
    const { user_id, user_type } = req.query;

    if (!user_id || !user_type) {
      return res.status(400).json({ status: false, message: "user_id and user_type are required" });
    }

    const { DeviceToken } = req.tenantModels;

    const tokens = await DeviceToken.findAll({
      where: { user_id, user_type, is_active: true },
      order: [["last_used_at", "DESC"]],
    });

    return res.status(200).json({ status: true, count: tokens.length, data: tokens });
  } catch (err) {
    console.error("Get Device Tokens Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteDeviceToken = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Token ID is required" });
    }

    const { DeviceToken } = req.tenantModels;
    const token = await DeviceToken.findByPk(id);

    if (!token) {
      return res.status(404).json({ status: false, message: "Device token not found" });
    }

    await token.destroy();

    return res.status(200).json({ status: true, message: "Device token deleted" });
  } catch (err) {
    console.error("Delete Device Token Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};
