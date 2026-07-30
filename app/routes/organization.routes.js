const express = require("express");
const router = express.Router();
const schoolcontroller = require("../controllers/schools");
const marketingController = require("../controllers/marketing");
const schoolSubscriptionController = require("../controllers/schoolSubscription");
const superAdminAuth = require("../controllers/superAdminAuth");
const billingPlansController = require("../controllers/billingPlans");
const subscriptionPaymentController = require("../controllers/subscriptionPayment");
const subscriptionDashboardController = require("../controllers/subscriptionDashboard");
const marketingTargetController = require("../controllers/marketingTarget");

// const democontroller = require("../controllers/Demo");
// const contactuscontroller = require("../controllers/contactus");
const checkPermission = require("../middleware/checkPermission");
const loadContext = require("../middleware/loadContext");
const auth = require("../middleware/auth");
const verifySuperAdmin = require("../middleware/verifySuperAdmin");

const upload = require("../middleware/upload"); // multer config (local disk — for XLSX)
const uploadS3 = require("../middleware/uploadS3"); // multer + S3 (for persistent files)

router.post(
  "/register",
  uploadS3.any(),
  schoolcontroller.registerSchool
);
// router.post("/demoRequest", democontroller.createDemo);
// router.post("/contactUs", contactuscontroller.createContactUs);
router.delete("/deleteschool/:id", verifySuperAdmin, schoolcontroller.deleteSchool);
router.get("/getSchoolDetails", auth, loadContext, schoolcontroller.getSchoolDetails);
router.get("/getschooldetails/:id", auth, schoolcontroller.getSchoolDetails);
router.put("/updateSchool/:id", verifySuperAdmin, uploadS3.any(), schoolcontroller.updateSchool);
router.get("/getallschools", schoolcontroller.getAllSchools);
router.get("/getallschooldetails", schoolcontroller.getAllSchoolDetails);
router.get("/school-logo/:id", schoolcontroller.getSchoolLogo);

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

// Marketing Login (no auth required)
router.post("/marketing/login", marketingTargetController.marketingLogin);

// Marketing Targets (Admin only)
router.post("/marketing-target", verifySuperAdmin, marketingTargetController.createTarget);
router.get("/marketing-targets", verifySuperAdmin, marketingTargetController.getTargets);
router.get("/marketing-target/:id", verifySuperAdmin, marketingTargetController.getTargetById);
router.put("/marketing-target/:id", verifySuperAdmin, marketingTargetController.updateTarget);
router.delete("/marketing-target/:id", verifySuperAdmin, marketingTargetController.deleteTarget);

// Marketing Visits
router.post("/marketing-visit", auth, marketingTargetController.addVisit);
router.get("/marketing-visits", auth, marketingTargetController.getVisits);
router.put("/marketing-visit/:id", auth, marketingTargetController.updateVisit);
router.delete("/marketing-visit/:id", auth, marketingTargetController.deleteVisit);

// Marketing Leads
router.post("/marketing-lead", auth, marketingTargetController.addLead);
router.get("/marketing-leads", auth, marketingTargetController.getLeads);
router.put("/marketing-lead/:id/status", auth, marketingTargetController.updateLeadStatus);
router.delete("/marketing-lead/:id", auth, marketingTargetController.deleteLead);

// Marketing Dashboard (dynamic SQL aggregates)
router.get("/marketing/dashboard/:marketing_id", auth, marketingTargetController.getDashboard);

// Super Admin Auth (no auth token required)
router.post("/superadmin/register", superAdminAuth.registerSuperAdmin);
router.post("/superadmin/login", superAdminAuth.login);
router.post("/superadmin/change-password", auth, superAdminAuth.changePassword);
router.post("/superadmin/forgot-password", superAdminAuth.forgotPassword);
router.post("/superadmin/reset-password", superAdminAuth.resetPassword);

// Super Admin Auth (Env-based, no DB)
router.post("/superadminlogin", superAdminAuth.loginWithEnv);
router.get("/superadmindashboard", verifySuperAdmin, superAdminAuth.dashboard);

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

// School Subscription List (Super Admin)
router.get("/school-subscriptions", verifySuperAdmin, schoolcontroller.getSchoolSubscriptions);

// Subscription Payments (Super Admin)
router.post("/subscription-payment", verifySuperAdmin, subscriptionPaymentController.recordPayment);
router.get("/getallsubscriptionpayments", verifySuperAdmin, subscriptionPaymentController.getAllPayments);
router.get("/getsubscriptionpaymentById/:id", verifySuperAdmin, subscriptionPaymentController.getPaymentById);
router.get("/getsubscriptionpaymentsBySchool/:schoolId", verifySuperAdmin, subscriptionPaymentController.getPaymentsBySchool);
router.put("/updatesubscriptionpaymentById/:id", verifySuperAdmin, subscriptionPaymentController.updatePayment);
router.delete("/deletesubscriptionpaymentById/:id", verifySuperAdmin, subscriptionPaymentController.deletePayment);
router.get("/subscriptionpaymentsdownload/:id", verifySuperAdmin, subscriptionPaymentController.downloadPaymentReceipt);

// Subscription Dashboard (Super Admin)
router.get("/subscription-summary", verifySuperAdmin, subscriptionDashboardController.getSubscriptionSummary);
router.get("/subscription-status", verifySuperAdmin, subscriptionDashboardController.getSchoolsByStatus);
router.get("/subscription-status/:status", verifySuperAdmin, subscriptionDashboardController.getSchoolsByStatus);
router.get("/upcoming-renewals", verifySuperAdmin, subscriptionDashboardController.getUpcomingRenewals);
router.get("/payment-history", verifySuperAdmin, subscriptionDashboardController.getPaymentHistory);
router.get("/paymenthistoryBySchoolId/:schoolId", verifySuperAdmin, subscriptionDashboardController.getPaymentHistory);
router.get("/school-subscription-detail/:schoolId", verifySuperAdmin, subscriptionDashboardController.getSchoolSubscriptionDetail);
router.get("/revenue-overview", verifySuperAdmin, subscriptionDashboardController.getRevenueOverview);

module.exports = router;
       