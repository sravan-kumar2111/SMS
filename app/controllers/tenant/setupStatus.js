const { getSetupStatus } = require("../../../services/setupStatus");

exports.getStatus = async (req, res) => {
  try {
    const data = await getSetupStatus(req.tenantModels, req.academicYearId);
    return res.status(200).json({ success: true, ...data });
  } catch (err) {
    console.error("Setup Status Error:", err);
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};
