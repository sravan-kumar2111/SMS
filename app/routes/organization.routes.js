const express = require("express");
const router = express.Router();
const schoolcontroller = require("../controllers/schools");
const marketingController = require("../controllers/marketing");
const schoolSubscriptionController = require("../controllers/schoolSubscription");
const superAdminAuth = require("../controllers/superAdminAuth");
const billingPlansController = require("../controllers/billingPlans");
// const democontroller = require("../controllers/Demo");
// const contactuscontroller = require("../controllers/contactus");
const checkPermission = require("../middleware/checkPermission");
const loadContext = require("../middleware/loadContext");
const auth = require("../middleware/auth");

const upload = require("../middleware/upload"); // multer config (local disk — for XLSX)
const uploadS3 = require("../middleware/uploadS3"); // multer + S3 (for persistent files)

router.post(
  "/register",
  uploadS3.any(),
  schoolcontroller.registerSchool
);
// router.post("/demoRequest", democontroller.createDemo);
// router.post("/contactUs", contactuscontroller.createContactUs);
router.delete("/deleteschool/:id",auth,loadContext, checkPermission("Schools", "delete"),schoolcontroller.deleteSchool);
router.get("/getSchoolDetails",auth,loadContext, checkPermission("Schools", "read"),schoolcontroller.getSchoolDetails);
router.get("/getschooldetails/:id",auth,loadContext, checkPermission("Schools", "read"),schoolcontroller.getSchoolDetails);
router.put("/updateSchool/:id", auth, loadContext, checkPermission("Schools", "update"), uploadS3.any(), schoolcontroller.updateSchool);
router.get("/getallschools", schoolcontroller.getAllSchools);
router.get("/getallschooldetails", schoolcontroller.getAllSchoolDetails);

// Marketing Team (Superadmin)
router.post("/marketing", auth, marketingController.addMarketingPerson);
router.get("/getallmarketing", auth, marketingController.getMarketingTeam);
router.get("/getmarketingById/:id", auth, marketingController.getMarketingPersonById);
router.put("/updatemarketingById/:id", auth, marketingController.updateMarketingPerson);
router.delete("/deletemarketingById/:id", auth, marketingController.deleteMarketingPerson);

// Marketing Attendance
router.post("/marketing-attendance", auth, marketingController.markAttendance);
router.get("/getallmarketing-attendance", auth, marketingController.getAttendance);
router.get("/getmarketing-attendanceById/:id", auth, marketingController.getAttendanceById);
router.put("/updatemarketing-attendanceById/:id", auth, marketingController.updateAttendance);
router.delete("/deletemarketing-attendanceById/:id", auth, marketingController.deleteAttendance);
router.post("/marketing-attendance/bulk", auth, marketingController.markBulkAttendance);

// Super Admin Auth (no auth token required)
router.post("/superadmin/register", superAdminAuth.registerSuperAdmin);
router.post("/superadmin/login", superAdminAuth.login);
router.post("/superadmin/change-password", auth, superAdminAuth.changePassword);
router.post("/superadmin/forgot-password", superAdminAuth.forgotPassword);
router.post("/superadmin/reset-password", superAdminAuth.resetPassword);

// School Subscriptions (Super Admin)
router.post("/subscription", auth, schoolSubscriptionController.createSubscription);
router.get("/getallsubscriptions", auth, schoolSubscriptionController.getAllSubscriptions);
router.get("/getsubscriptionById/:id", auth, schoolSubscriptionController.getSubscriptionById);
router.put("/updatesubscriptionById/:id", auth, schoolSubscriptionController.updateSubscription);
router.delete("/deletesubscriptionById/:id", auth, schoolSubscriptionController.deleteSubscription);

// Billing Plans (Super Admin)
router.post("/billing", auth, billingPlansController.createBilling);
router.get("/getallbillings", auth, billingPlansController.getAllBillings);
router.get("/getbillingById/:id", auth, billingPlansController.getBillingById);
router.put("/updatebillingById/:id", auth, billingPlansController.updateBilling);
router.delete("/deletebillingById/:id", auth, billingPlansController.deleteBilling);

module.exports = router;
       