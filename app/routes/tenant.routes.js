const express = require("express");
const router = express.Router();

const checkPermission = require("../middleware/checkPermission");
const loadContext = require("../middleware/loadContext");
const auth = require("../middleware/auth");
const checkSubscriptionStatus = require("../middleware/checkSubscriptionStatus");
//const { upload } = require("../middleware/upload");

const tenantstaffController = require("../controllers/tenant/user");
const tenantClassController = require("../controllers/tenant/class");
const staffController = require("../controllers/tenant/staff");
const studentController = require("../controllers/tenant/students");
const parentController = require("../controllers/tenant/parents");
const upload = require("../middleware/upload");
const uploadS3 = require("../middleware/uploadS3");
const receiptController = require("../controllers/tenant/Receipt");
const ledgerController = require("../controllers/tenant/Ledger");
const admissionController = require("../controllers/tenant/adminssions");
const homeworkController = require("../controllers/tenant/homework");
const markController = require("../controllers/tenant/marks");
const payrollController = require("../controllers/tenant/payroll");
const payslipController = require("../controllers/tenant/payslip");
const leaveController = require("../controllers/tenant/leaves");
const attendanceController = require("../controllers/tenant/attendance");
const attendanceReportController = require("../controllers/tenant/attendanceReport");
const staffAttendanceController = require("../controllers/tenant/staffAttendance");
const timetableController = require("../controllers/tenant/timetable");
const examsTimetableController = require("../controllers/tenant/exams_timetable");
const complaintController = require("../controllers/tenant/complaints");
const notificationController = require("../controllers/tenant/notification");
const deviceTokenController = require("../controllers/tenant/deviceToken");
const announcementController = require("../controllers/tenant/announcements");
const subjectController = require("../controllers/tenant/subjects");
const studyMaterialController = require("../controllers/tenant/studyMaterials");
const confirmAdmissionController = require("../controllers/tenant/confirmAdmissions");
const holidayController = require("../controllers/tenant/holiday");
const reportController = require("../controllers/tenant/reports");
const schoolWorkingDayController = require("../controllers/tenant/schoolWorkingDay");
const accountantReportController = require("../controllers/tenant/accountantReport");
const academicYearController = require("../controllers/tenant/academicYear");
const studentPromotionController = require("../controllers/tenant/studentPromotion");
const sectionController = require("../controllers/tenant/section");
const examController = require("../controllers/tenant/exams");
const homeworkSubmissionController = require("../controllers/tenant/homeworkSubmission");
const carryForwardController = require("../controllers/tenant/carryForward");

// Auth
router.post("/userlogin", tenantstaffController.loginUser);
router.post("/otpverify", tenantstaffController.verifyOtp);
router.post("/resendotp", tenantstaffController.resendOtp);
router.get("/getuserById/:id", auth, loadContext, tenantstaffController.getUserById);
router.post("/logout", auth, loadContext, tenantstaffController.logoutUser);

router.post("/studentlogin", studentController.studentLogin);

// Support Tickets (before global middleware so super admin tokens work)
const supportTicketController = require("../controllers/supportTicket");
router.post("/supportticket", auth, uploadS3.array("attachments"), supportTicketController.createTicket);
router.get("/getalltickets", auth, supportTicketController.getAllTickets);
router.get("/getticketById/:id", auth, supportTicketController.getTicketById);
router.get("/getticketsbyschool/:schoolId", auth, supportTicketController.getTicketsBySchool);
router.put("/updatesupportticket/:id", auth, uploadS3.array("attachments"), supportTicketController.updateTicket);
router.delete("/deletesupportticket/:id", auth, supportTicketController.deleteTicket);

// Master Announcements (before global middleware so super admin tokens work)
const masterAnnouncementController = require("../controllers/announcement");
router.post("/createannouncement", auth, uploadS3.array("attachments"), masterAnnouncementController.createAnnouncement);
router.get("/getallannouncements", auth, masterAnnouncementController.getAllAnnouncements);
router.get("/getannouncementById/:id", auth, masterAnnouncementController.getAnnouncementById);
router.get("/getannouncementsbyschool/:schoolId", auth, masterAnnouncementController.getAnnouncementsBySchool);
router.put("/updateannouncement/:id", auth, uploadS3.array("attachments"), masterAnnouncementController.updateAnnouncement);
router.delete("/deleteannouncement/:id", auth, masterAnnouncementController.deleteAnnouncement);

router.use(auth, loadContext, checkSubscriptionStatus);

// Classes
router.post("/class", auth, loadContext, tenantClassController.addClass);
router.post("/class/bulk", auth, loadContext, upload.single("file"), tenantClassController.addClassBulk);
router.get("/getallclasses", auth, loadContext, tenantClassController.getClasses);
router.get("/getclassById/:id", auth, loadContext, tenantClassController.getClassById);
router.put("/updateclassById/:id", auth, loadContext, tenantClassController.updateClass);
router.get("/getclassstrength/:id", auth, loadContext, tenantClassController.getClassStrength);
router.delete("/deleteclassById/:id", auth, loadContext, tenantClassController.deleteClass);
router.get("/getsectionsbyclassId/:classId", auth, loadContext, tenantClassController.getSectionsByClassId);

// Staff
router.get("/staffstats", auth, loadContext, staffController.getStaffStats);
router.get("/staffloginstatus", auth, loadContext, staffController.getStaffLoginStatus);
router.get("/getallstaff", auth, loadContext, staffController.getStaff);
router.get("/getstaffById/:id", auth, loadContext, staffController.getStaffById);
router.get("/getstaffdetailsById/:id", auth, loadContext, staffController.getStaffDetailsById);
router.post("/staff", auth, loadContext, uploadS3.any(), staffController.addStaff);
router.post("/staff/bulk", auth, loadContext, upload.single("file"), staffController.addStaffBulk);
router.put("/updatestaffById/:id", auth, loadContext, uploadS3.any(), staffController.updateStaff);
router.delete("/deletestaffById/:id", auth, loadContext, staffController.deleteStaff);

// Students
router.get("/getallstudents", auth, loadContext, studentController.getStudents);
router.get("/getstudentsById/:id", auth, loadContext, studentController.getStudentById);
router.post("/createstudents", auth, loadContext, uploadS3.any(), studentController.addStudent);
router.post("/students/bulk", auth, loadContext, upload.single("file"), studentController.addStudents);
router.put("/updatestudentById/:id", auth, loadContext, studentController.updateStudent);
router.delete("/deletestudentById/:id", auth, loadContext, studentController.deleteStudent);
router.get("/getstudentsbyteacher", auth, loadContext, studentController.getStudentsByTeacherId);

// Parents
router.get("/getallparents", auth, loadContext, parentController.getParents);
router.get("/getparentById/:id", auth, loadContext, parentController.getParentById);
router.post("/createparents", auth, loadContext, uploadS3.any(), parentController.addParent);
router.post("/parents/bulk", auth, loadContext, upload.single("file"), parentController.addParents);
router.put("/updateparentById/:id", auth, loadContext, parentController.updateParent);
router.delete("/deleteparentById/:id", auth, loadContext, parentController.deleteParent);

// Receipts
router.get("/getreceipts", auth, loadContext, receiptController.getReceipts);
router.post("/createreceipt", auth, loadContext, receiptController.createReceipt);
router.get("/getreceiptById/:id", auth, loadContext, receiptController.getReceiptById);
router.get("/searchstudents", auth, loadContext, receiptController.searchStudents);

// Ledger
router.post("/createledgerentry", auth, loadContext, uploadS3.single("attachment"), ledgerController.createLedgerEntry);
router.get("/getalledgerentries", auth, loadContext, ledgerController.getAllLedgerEntries);
router.get("/getledgerentryById/:id", auth, loadContext, ledgerController.getLedgerEntryById);
router.put("/updateledgerentryById/:id", auth, loadContext, uploadS3.single("attachment"), ledgerController.updateLedgerEntry);
router.delete("/deleteledgerentryById/:id", auth, loadContext, ledgerController.deleteLedgerEntry);
router.get("/gettotalexpensesbymonth", auth, loadContext, ledgerController.getTotalExpensesByMonth);
router.get("/getbalancesheet", auth, loadContext, ledgerController.getBalanceSheet);
router.get("/getdashboard", auth, loadContext, ledgerController.getDashboard);

// Admissions Pipeline
router.get("/getalladmissions", auth, loadContext, admissionController.getAdmissions);
router.get("/getadmissionById/:id", auth, loadContext, admissionController.getAdmissionById);
router.post("/createadmissions", auth, loadContext, admissionController.addAdmission);
router.put("/updateadmissionById/:id", auth, loadContext, admissionController.updateAdmission);
router.delete("/deleteadmissionById/:id", auth, loadContext, admissionController.deleteAdmission);

router.get("/getenquiries", auth, loadContext, admissionController.getEnquiries);
router.get("/getinterviewlist", auth, loadContext, admissionController.getInterviewList);
router.get("/getdocsverificationlist", auth, loadContext, admissionController.getDocsVerificationList);
router.get("/getconfirmedadmissions", auth, loadContext, admissionController.getConfirmedAdmissions);
router.get("/getdeclinedadmissions", auth, loadContext, admissionController.getDeclinedAdmissions);
router.put("/shortlist-to-interview/:id", auth, loadContext, admissionController.shortlistToInterview);
router.put("/shortlist-to-docs/:id", auth, loadContext, admissionController.shortlistToDocs);
router.put("/confirm-admission/:id", auth, loadContext, admissionController.confirmAdmission);
router.put("/decline-admission/:id", auth, loadContext, admissionController.declineAdmission);
router.post("/uploadadmissiondocument/:id", auth, loadContext, uploadS3.single("file"), admissionController.uploadAdmissionDocument);
router.get("/getadmissiondocuments/:admissionId", auth, loadContext, admissionController.getAdmissionDocuments);
router.get("/getadmissionsthisweek", auth, loadContext, admissionController.getAdmissionsThisWeek);

// Homework
router.get("/gethomeworkByClass", auth, loadContext, homeworkController.getHomeworkByClass);
router.get("/getallhomework", auth, loadContext, homeworkController.getHomeworks);
router.get("/gethomeworkById/:id", auth, loadContext, homeworkController.getHomeworkById);
router.post("/createhomework", auth, loadContext, uploadS3.any(), homeworkController.addHomework);
router.put("/updatehomeworkById/:id", auth, loadContext, homeworkController.updateHomework);
router.put("/homework/:id/publish", auth, loadContext, homeworkController.publishHomework);
router.delete("/deletehomeworkById/:id", auth, loadContext, homeworkController.deleteHomework);
router.get("/pendinghomeworkbyteacher",auth, loadContext, homeworkController.getPendingHomeworkByTeacher);
router.get("/homeworkthisweek", auth, loadContext, homeworkController.getThisWeekHomework);
router.get("/homeworkdownload/:id", auth, loadContext, homeworkController.downloadHomeworkFile);

// Homework Submissions
router.post("/createhomeworksubmission", auth, loadContext, uploadS3.any(), homeworkSubmissionController.createHomeworkSubmission);
router.get("/getallhomeworksubmissions", auth, loadContext, homeworkSubmissionController.getAllHomeworkSubmissions);
router.get("/gethomeworksubmissionById/:id", auth, loadContext, homeworkSubmissionController.getHomeworkSubmissionById);
router.get("/getsubmissionsbyhomeworkId/:homeworkId", auth, loadContext, homeworkSubmissionController.getSubmissionsByHomeworkId);
router.get("/getsubmissionsbystudentId/:studentId", auth, loadContext, homeworkSubmissionController.getSubmissionsByStudentId);
router.put("/updatehomeworksubmissionById/:id", auth, loadContext, uploadS3.any(), homeworkSubmissionController.updateHomeworkSubmission);
router.delete("/deletehomeworksubmissionById/:id", auth, loadContext, homeworkSubmissionController.deleteHomeworkSubmission);

// Marks
router.get("/getallmarks", auth, loadContext, markController.getMarks);
router.get("/getmarkById/:id", auth, loadContext, markController.getMarkById);
router.post("/createmarks", auth, loadContext, markController.addMark);
router.put("/updatemarkById/:id", auth, loadContext, markController.updateMark);
  router.post("/marks/bulk", auth, loadContext, markController.addBulkMarks);
  router.post("/markspublish", auth, loadContext, markController.publishResults);
router.delete("/deletemarkById/:id", auth, loadContext, markController.deleteMark);
router.get("/studentsbysubject", auth, loadContext, markController.getStudentsBySubject);
router.get("/getmarksbystudentId", auth, loadContext, markController.getMarksByStudentId);
router.get("/marksdownload", auth, loadContext, markController.downloadMarksByStudentId);

// Payroll
router.get("/getallpayroll", auth, loadContext, payrollController.getPayrolls);
router.get("/getpayrollById/:id", auth, loadContext, payrollController.getPayrollById);
router.post("/createpayroll", auth, loadContext, payrollController.addPayroll);
router.put("/updatepayrollById/:id", auth, loadContext, payrollController.updatePayroll);
router.put("/payroll/:id/process", auth, loadContext, payrollController.processPayroll);
router.delete("/deletepayrollById/:id", auth, loadContext, payrollController.deletePayroll);

// Payslips
router.post("/createpayslips", auth, loadContext, payslipController.createPayslip);
router.get("/getallpayslips", auth, loadContext, payslipController.getAllPayslips);
router.get("/getPayslipsByStaff/:staff_id", auth, loadContext, payslipController.getPayslipsByStaff);
router.get("/getmonthlypayrollsummary", auth, loadContext, payslipController.getMonthlyPayrollSummary);
router.post("/generatebulkpayslips", auth, loadContext, payslipController.generateBulkPayslips);
router.get("/getpayslipById/:id", auth, loadContext, payslipController.getPayslipById);
router.get("/downloadpayslip/:id", auth, loadContext, payslipController.downloadPayslip);
router.put("/updatepayslipById/:id", auth, loadContext, payslipController.updatePayslip);
router.delete("/deletepayslipById/:id", auth, loadContext, payslipController.deletePayslip);
router.get("/getpayrollhistory", auth, loadContext, payslipController.getPayrollHistory);
router.get("/getmonthlypaidpayroll", auth, loadContext, payslipController.getMonthlyPaidPayroll);

// Leaves
router.get("/leavebalance", auth, loadContext, leaveController.getLeaveBalance);
router.get("/getpendingleaves", auth, loadContext, leaveController.getPendingLeaves);
router.get("/getallleaves", auth, loadContext, leaveController.getLeaves);
router.get("/getleaveById/:id", auth, loadContext, leaveController.getLeaveById);
router.post("/createleaves", auth, loadContext, leaveController.addLeave);
router.put("/updateleaveById/:id", auth, loadContext, leaveController.updateLeave);
router.put("/leaves/:id/approve", auth, loadContext, leaveController.approveLeave);
router.put("/leaves/:id/reject", auth, loadContext, leaveController.rejectLeave);
router.delete("/deleteleaveById/:id", auth, loadContext, leaveController.deleteLeave);

// Attendance
router.get("/getallattendance", auth, loadContext, attendanceController.getAttendance);
router.get("/getattendanceById/:id", auth, loadContext, attendanceController.getStudentAttendanceById);
router.post("/createattendance", auth, loadContext, attendanceController.markAttendance);
router.put("/updateattendanceById/:id", auth, loadContext, attendanceController.updateAttendance);
router.post("/attendance/bulk", auth, loadContext, attendanceController.markBulkAttendance);
router.delete("/deleteattendanceById/:id", auth, loadContext, attendanceController.deleteAttendance);
router.get("/getMonthlyAttendanceByStudentId", auth, loadContext, attendanceController.getMonthlyAttendanceByStudentId);
router.get("/getWeeklyAttendanceByStudentId", auth, loadContext, attendanceController.getWeeklyAttendanceByStudentId);
router.get("/class-attendance-status", auth, loadContext, attendanceController.getClassAttendanceStatus);
router.get("/getallclassestodayattendance", auth, loadContext, attendanceController.getAllClassesTodayAttendance);
router.get("/getclasstodayattendance", auth, loadContext, attendanceController.getClassTodayAttendance);
router.get("/getschooltodayattendance", auth, loadContext, attendanceController.getSchoolTodayAttendance);
router.get("/getYearlyAttendance", auth, loadContext, attendanceController.getYearlyAttendance);
router.get("/attendance/roster", auth, loadContext, attendanceController.getClassRoster);
router.post("/attendance/roster", auth, loadContext, attendanceController.getClassRoster);
router.get("/attendance-percentage", auth, loadContext, attendanceController.getStudentAttendancePercentage);
router.get("/teacher-class-attendance", auth, loadContext, attendanceController.getTeacherClassAttendance);
router.get("/studentsbyclasssection", auth, loadContext, attendanceController.getStudentsByClassAndSection);
router.get("/getstudenttodayattendance", auth, loadContext, attendanceController.getStudentTodayAttendanceByStudentId);
router.get("/absentmorethan5days", auth, loadContext, attendanceController.getStudentsAbsentMoreThan5Days);
router.get("/getteachertodayattendancesummary", auth, loadContext, attendanceController.getTeacherTodayAttendanceSummary);
router.post("/attendance-report", auth, loadContext, attendanceReportController.generateAttendanceReport);
// Staff Attendance
router.get("/getallstaffattendance", auth, loadContext, staffAttendanceController.getStaffAttendance);
router.get("/getstaffattendanceById/:id", auth, loadContext, staffAttendanceController.getStaffAttendanceById);
router.get("/getstaffattendanceByStaffId/:staff_id", auth, loadContext, staffAttendanceController.getStaffAttendanceByStaffId);
router.post("/createstaffattendance", auth, loadContext, staffAttendanceController.markStaffAttendance);
router.put("/updatestaffattendanceById/:id", auth, loadContext, staffAttendanceController.updateStaffAttendance);
router.delete("/deletestaffattendanceById/:id", auth, loadContext, staffAttendanceController.deleteStaffAttendance);
router.get("/getMonthlyStaffAttendance", auth, loadContext, staffAttendanceController.getMonthlyStaffAttendance);
router.get("/getDateRangeStaffAttendance", auth, loadContext, staffAttendanceController.getDateRangeStaffAttendance);
router.get("/getYearlyStaffAttendance", auth, loadContext, staffAttendanceController.getYearlyStaffAttendance);
router.post("/bulkaddstaffattendance", auth, loadContext, staffAttendanceController.bulkAddStaffAttendance);

// Timetable
router.get("/getalltimetable", auth, loadContext, timetableController.getTimetables);
router.get("/gettimetableById/:id", auth, loadContext, timetableController.getTimetableById);
router.post("/createtimetable", auth, loadContext, timetableController.addTimetable);
router.post("/timetable/bulk", auth, loadContext, upload.single("file"), timetableController.addTimetableBulk);
router.put("/updatetimetableById/:id", auth, loadContext, timetableController.updateTimetable);
router.delete("/deletetimetableById/:id", auth, loadContext, timetableController.deleteTimetable);
router.get("/getcurrentrunningperiod", auth, loadContext, timetableController.getCurrentRunningPeriod);
router.get("/totalperiodsperweek", auth, loadContext, timetableController.getTotalPeriodsPerWeek);
router.get("/getteachinghours", auth, loadContext, timetableController.getTeachingHours);
router.get("/getfreeperiods", auth, loadContext, timetableController.getFreePeriods);
router.get("/getteacherTodayTimetable", auth, loadContext, timetableController.getTeacherTodayTimetable);
router.get("/remaining-periods", auth, loadContext, timetableController.getRemainingPeriodsByClassSection);
router.get("/free-teachers", auth, loadContext, timetableController.getCurrentFreeTeachers);
router.get("/downloadtimetable", auth, loadContext, timetableController.downloadTimetablePdf);

// Exams
router.post("/createexam", auth, loadContext, examController.addExam);
router.get("/getallexams", auth, loadContext, examController.getExams);
router.get("/getexamById/:id", auth, loadContext, examController.getExamById);
router.put("/updateexamById/:id", auth, loadContext, examController.updateExam);
router.delete("/deleteexamById/:id", auth, loadContext, examController.deleteExam);

// Exams Timetable
router.get("/getallexams-timetable", auth, loadContext, examsTimetableController.getExamsTimetables);
router.get("/getexams-timetableById/:id", auth, loadContext, examsTimetableController.getExamsTimetableById);
router.post("/createexams-timetable", auth, loadContext, examsTimetableController.addExamsTimetable);
router.post("/exams-timetable/bulk", auth, loadContext, upload.single("file"), examsTimetableController.addExamsTimetableBulk);
router.put("/updateexams-timetableById/:id", auth, loadContext, examsTimetableController.updateExamsTimetable);
router.delete("/deleteexams-timetableById/:id", auth, loadContext, examsTimetableController.deleteExamsTimetable);
router.get("/getexam-subjects", auth, loadContext, examsTimetableController.getExamSubjects);
router.get("/availableteachersforexam", auth, loadContext, examsTimetableController.getAvailableTeachersForExam);
router.get("/examtimetableByTeacherId/:teacherId", auth, loadContext, examsTimetableController.getExamsTimetableByTeacherId);
router.get("/todayexamtimetable", auth, loadContext, examsTimetableController.getTodayExamTimetable);
router.get("/upcomingexams", auth, loadContext, examsTimetableController.getUpcomingExamTimetable);

// Complaints
router.get("/getallcomplaints", auth, loadContext, complaintController.getComplaints);
router.get("/getcomplaintById/:id", auth, loadContext, complaintController.getComplaintById);
router.post("/createcomplaints", auth, loadContext, complaintController.addComplaint);
router.put("/updatecomplaintById/:id", auth, loadContext, complaintController.updateComplaint);
router.put("/resolvecomplaint/:id", auth, loadContext, complaintController.resolveComplaint);
router.put("/rejectcomplaint/:id", auth, loadContext, complaintController.rejectComplaint);
router.delete("/deletecomplaintById/:id", auth, loadContext, complaintController.deleteComplaint);

// Notifications
router.get("/notifications/unread-count", auth, loadContext, notificationController.getUnreadCount);
router.get("/getallnotifications", auth, loadContext, notificationController.getNotifications);
router.get("/getnotificationById/:id", auth, loadContext, notificationController.getNotificationById);
router.patch("/notifications/:id/read", auth, loadContext, notificationController.markAsRead);
router.patch("/notifications/read-all", auth, loadContext, notificationController.markAllAsRead);
router.delete("/notifications/:id", auth, loadContext, notificationController.deleteNotification);
router.delete("/notifications", auth, loadContext, notificationController.deleteAllNotifications);

// Device Tokens (FCM)
router.post("/registerdevicetoken", auth, loadContext, deviceTokenController.registerDeviceToken);
router.post("/removedevicetoken", auth, loadContext, deviceTokenController.removeDeviceToken);
router.get("/getdevicetokens", auth, loadContext, deviceTokenController.getDeviceTokensByUser);
router.delete("/deletedevicetoken/:id", auth, loadContext, deviceTokenController.deleteDeviceToken);

// Announcements
router.get("/getallannouncements", auth, loadContext, announcementController.getAnnouncements);
router.get("/getannouncementsByType", auth, loadContext, announcementController.getAnnouncementsByType);
router.post("/createannouncements", auth, loadContext, announcementController.createAnnouncement);
router.put("/updateannouncements/:announcement_id", auth, loadContext, announcementController.editAnnouncement);
router.delete("/deleteannouncements/:announcement_id", auth, loadContext, announcementController.deleteAnnouncement);

// Subjects
router.post("/subjects", auth, loadContext, subjectController.addSubject);
router.post("/subjects/bulk", auth, upload.single("file"), loadContext, subjectController.addSubjectsBulk);
router.get("/getallsubjects", auth, loadContext, subjectController.getSubjects);
router.get("/getsubjectById/:id", auth, loadContext, subjectController.getSubjectById);
router.put("/updatesubjectById/:id", auth, loadContext, subjectController.updateSubject);
router.delete("/deletesubjectById/:id", auth, loadContext, subjectController.deleteSubject);
router.get("/getsubjectsBySectionId/:sectionid", auth, loadContext, subjectController.getSubjectsBySectionId);

// Study Materials
router.post("/createstudymaterial", auth, loadContext, uploadS3.any(), studyMaterialController.addStudyMaterial);
router.get("/getallstudymaterials", auth, loadContext, studyMaterialController.getStudyMaterials);
router.get("/getstudymaterialsbyfilter", auth, loadContext, studyMaterialController.getStudyMaterialsByFilter);
router.get("/getstudymaterialById/:id", auth, loadContext, studyMaterialController.getStudyMaterialById);
router.get("/downloadstudymaterial/:id", auth, loadContext, studyMaterialController.downloadStudyMaterial);
router.put("/updatestudymaterialById/:id", auth, loadContext, uploadS3.any(), studyMaterialController.updateStudyMaterial);
router.delete("/deletestudymaterialById/:id", auth, loadContext, studyMaterialController.deleteStudyMaterial);

// Confirm Admissions
router.post("/createconfirmadmission", auth, loadContext, confirmAdmissionController.addConfirmAdmission);
router.get("/getallconfirmadmissions", auth, loadContext, confirmAdmissionController.getConfirmAdmissions);
router.get("/getconfirmadmissionById/:id", auth, loadContext, confirmAdmissionController.getConfirmAdmissionById);
router.put("/updateconfirmadmissionById/:id", auth, loadContext, confirmAdmissionController.updateConfirmAdmission);
router.delete("/deleteconfirmadmissionById/:id", auth, loadContext, confirmAdmissionController.deleteConfirmAdmission);

// Holidays
router.post("/createholidays", auth, loadContext, holidayController.addHoliday);
router.get("/getallholidays", auth, loadContext, holidayController.getHolidays);
router.get("/getholidayById/:id", auth, loadContext, holidayController.getHolidayById);
router.put("/updateholidayById/:id", auth, loadContext, holidayController.updateHoliday);
router.delete("/deleteholidayById/:id", auth, loadContext, holidayController.deleteHoliday);
router.post("/bulkaddholidays", auth, loadContext, holidayController.bulkAddHolidays);
router.get("/holidaysdownload", auth, loadContext, holidayController.downloadHolidayPdf);

// Reports
router.post("/createreports", auth, loadContext, reportController.addReport);
router.get("/getallreports", auth, loadContext, reportController.getReports);
router.get("/getreportById/:id", auth, loadContext, reportController.getReportById);
router.put("/updatereportById/:id", auth, loadContext, reportController.updateReport);
router.get("/downloadreport/:id", auth, loadContext, reportController.downloadReport);
router.delete("/deletereportById/:id", auth, loadContext, reportController.deleteReport);
router.post("/attendance-report", auth, loadContext, reportController.generateAttendanceReport);
router.post("/student-report", auth, loadContext, reportController.generateStudentReport);
router.post("/staff-report", auth, loadContext, reportController.generateStaffReport);
router.get("/getrecentlygeneratedreports", auth, loadContext, reportController.getRecentlyGeneratedReports);
router.post("/monthlyfeecollectionreport", auth, loadContext, reportController.generateMonthlyFeeCollectionReport);

// Accountant Reports
router.get("/getreports", auth, loadContext, accountantReportController.getReports);
router.post("/generateReport", auth, loadContext, accountantReportController.generateReport);
router.delete("/deletereport/:id", auth, loadContext, accountantReportController.deleteReport);

// Academic Years
router.patch("/academic-years/select", auth, loadContext, academicYearController.selectAcademicYear);
router.post("/academic-years", auth, loadContext, academicYearController.createAcademicYear);
router.get("/getallacademicyears", auth, loadContext, academicYearController.getAllAcademicYears);
router.get("/getacademicyearById/:id", auth, loadContext, academicYearController.getAcademicYearById);
router.put("/updateAcademicYear/:id", auth, loadContext, academicYearController.updateAcademicYear);
router.delete("/deleteacademicyear/:id", auth, loadContext, academicYearController.deleteAcademicYear);
router.get("/getacademicyeardashboard/:id", auth, loadContext, academicYearController.getAcademicYearDashboard);
router.get("/getacademicyearstudents/:id", auth, loadContext, academicYearController.getStudentsByAcademicYear);
router.get("/getacademicyearstaffs/:id", auth, loadContext, academicYearController.getStaffsByAcademicYear);
router.get("/getacademicyearclasses/:id", auth, loadContext, academicYearController.getClassesByAcademicYear);
router.get("/getacademicyearsubjects/:id", auth, loadContext, academicYearController.getSubjectsByAcademicYear);
router.get("/getacademicyearattendance/:id", auth, loadContext, academicYearController.getAttendanceByAcademicYear);
router.get("/getexamsbyacademicyear/:id", auth, loadContext, academicYearController.getExamsByAcademicYear);
router.get("/getresultsbyacademicyear/:id", auth, loadContext, academicYearController.getResultsByAcademicYear);
router.get("/getfeesbyacademicyear/:id", auth, loadContext, academicYearController.getFeesByAcademicYear);

// Carry Forward
router.post("/carryforwardpreview", auth, loadContext, academicYearController.carryForwardPreview);
router.post("/carryforwardexecute", auth, loadContext, academicYearController.carryForwardExecute);
router.post("/carryforward", auth, loadContext, carryForwardController.carryForward);

// Student Promotions
router.post("/student-promotions", auth, loadContext, studentPromotionController.promoteStudents);

// Sections
router.post("/createsections", auth, loadContext, sectionController.createSection);
router.post("/section/bulk", auth, loadContext, upload.single("file"), sectionController.createSectionBulk);
router.get("/getallsections", auth, loadContext, sectionController.getSections);
router.get("/getsections/:id", auth, loadContext, sectionController.getSectionById);
router.get("/getsectionstrength/:sectionId", auth, loadContext, sectionController.getSectionStrength);
router.get("/getunassignedteachers", auth, loadContext, sectionController.getUnassignedTeachers);
router.put("/updatesection/:id", auth, loadContext, sectionController.updateSection);
router.delete("/deletesection/:id", auth, loadContext, sectionController.deleteSection);

// School Working Days
router.post("/createschoolworkingday", auth, loadContext, schoolWorkingDayController.addSchoolWorkingDay);
router.get("/getallschoolworkingdays", auth, loadContext, schoolWorkingDayController.getSchoolWorkingDays);
router.get("/getschoolworkingdayById/:id", auth, loadContext, schoolWorkingDayController.getSchoolWorkingDayById);
router.put("/updateschoolworkingday/:id", auth, loadContext, schoolWorkingDayController.updateSchoolWorkingDay);
router.delete("/deleteschoolworkingday/:id", auth, loadContext, schoolWorkingDayController.deleteSchoolWorkingDay);

// Departments
const departmentController = require("../controllers/tenant/department");
router.post("/createdepartments", auth, loadContext, departmentController.createDepartment);
router.get("/getalldepartments", auth, loadContext, departmentController.getDepartments);
router.get("/getdepartmentById/:id", auth, loadContext, departmentController.getDepartmentById);
router.put("/updatedepartmentById/:id", auth, loadContext, departmentController.updateDepartment);
router.delete("/deletedepartmentById/:id", auth, loadContext, departmentController.deleteDepartment);
router.post("/bulkadddepartments", auth, loadContext, departmentController.bulkAddDepartments);

// Staff Leave Allocations
const staffLeaveAllocationController = require("../controllers/tenant/staffLeaveAllocation");
router.post("/createleaveallocation", auth, loadContext, staffLeaveAllocationController.addAllocation);
router.get("/getallleaveallocations", auth, loadContext, staffLeaveAllocationController.getAllocations);
router.get("/getleaveallocationById/:id", auth, loadContext, staffLeaveAllocationController.getAllocationById);
router.put("/updateleaveallocation/:id", auth, loadContext, staffLeaveAllocationController.updateAllocation);
router.delete("/deleteleaveallocation/:id", auth, loadContext, staffLeaveAllocationController.deleteAllocation);
router.get("/staffleavesummary", auth, loadContext, staffLeaveAllocationController.getStaffLeaveSummary);

// Payments
const paymentController = require("../controllers/tenant/payment");
router.post("/createpayment", auth, loadContext, paymentController.createPayment);
router.get("/getallpayments", auth, loadContext, paymentController.getAllPayments);
router.get("/getpaymentById/:id", auth, loadContext, paymentController.getPaymentById);
router.get("/getpaymentsbystudentid/:student_id", auth, loadContext, paymentController.getPaymentsByStudentId);
router.put("/updatepaymentById/:id", auth, loadContext, paymentController.updatePayment);
router.delete("/deletepaymentById/:id", auth, loadContext, paymentController.deletePayment);
router.get("/getallpendingfees", auth, loadContext, paymentController.getAllPendingFees);
router.get("/getpendingfeesbystudentid/:student_id", auth, loadContext, paymentController.getPendingFeesByStudentId);
router.get("/getincomesummary", auth, loadContext, paymentController.getIncomeSummary);
router.get("/getrecentincometransactions", auth, loadContext, paymentController.getRecentIncomeTransactions);
router.get("/getdashboardsummary", auth, loadContext, paymentController.getDashboardSummary);
router.get("/gettodaypayments", auth, loadContext, paymentController.getTodayPayments);
router.get("/downloadpaymentreceipt/:id", auth, loadContext, paymentController.downloadPaymentReceipt);

// Record Fee Payments
const recordFeePaymentController = require("../controllers/tenant/recordFeePayment");
router.post("/createrecordfeepayment", auth, loadContext, recordFeePaymentController.createRecordFeePayment);
router.get("/getallrecordfeepayments", auth, loadContext, recordFeePaymentController.getAllRecordFeePayments);
router.get("/getrecordfeepaymentById/:id", auth, loadContext, recordFeePaymentController.getRecordFeePaymentById);
router.get("/getpaymentsbystudentid2/:student_id", auth, loadContext, recordFeePaymentController.getPaymentsByStudentId);
router.put("/updaterecordfeepaymentById/:id", auth, loadContext, recordFeePaymentController.updateRecordFeePayment);
router.delete("/deleterecordfeepaymentById/:id", auth, loadContext, recordFeePaymentController.deleteRecordFeePayment);
router.get("/downloadrecordfeepaymentById/:id", auth, loadContext, recordFeePaymentController.downloadRecordFeePaymentById);

// ===============================
// New Fee Module - Fee Head Master
// ===============================
const feeHeadMasterController = require("../controllers/tenant/feeHeadMasterController");
router.post("/addfeehead", auth, loadContext, feeHeadMasterController.createFeeHead);
router.get("/getallfeeheads", auth, loadContext, feeHeadMasterController.getAllFeeHeads);
router.get("/getfeeheadById/:id", auth, loadContext, feeHeadMasterController.getFeeHeadById);
router.put("/updatefeeheadById/:id", auth, loadContext, feeHeadMasterController.updateFeeHead);
router.delete("/deletefeeheadById/:id", auth, loadContext, feeHeadMasterController.deleteFeeHead);

// Fee Structure
const feeStructureController = require("../controllers/tenant/feeStructureController");
router.post("/addfee", auth, loadContext, feeStructureController.createFeeStructure);
router.get("/getallfeeheadmappings", auth, loadContext, feeStructureController.getAllFeeStructures);
router.get("/getfeeheadmappingById/:id", auth, loadContext, feeStructureController.getFeeStructureById);
router.get("/getfeesbystudentid/:studentId", auth, loadContext, feeStructureController.getFeesByStudentId);
router.put("/updatefeeheadmappingById/:id", auth, loadContext, feeStructureController.updateFeeStructure);
router.delete("/deletefeeheadmappingById/:id", auth, loadContext, feeStructureController.deleteFeeStructure);

// Student Fee Assignment
const studentFeeAssignmentController = require("../controllers/tenant/studentFeeAssignmentController");
router.post("/createassignment", auth, loadContext, studentFeeAssignmentController.createAssignment);
router.post("/bulkcreateassignments", auth, loadContext, studentFeeAssignmentController.bulkCreateAssignments);
router.get("/getassignmentsbystudent/:studentId", auth, loadContext, studentFeeAssignmentController.getAssignmentsByStudent);
router.get("/getAssignmentsByFeeStructure/:feeStructureId", auth, loadContext, studentFeeAssignmentController.getAssignmentsByFeeStructure);
router.get("/getallassignments", auth, loadContext, studentFeeAssignmentController.getAllAssignments);
router.get("/getAssignmentById/:id", auth, loadContext, studentFeeAssignmentController.getAssignmentById);
router.put("/updateassignment/:id", auth, loadContext, studentFeeAssignmentController.updateAssignment);
router.delete("/deleteAssignment/:id", auth, loadContext, studentFeeAssignmentController.deleteAssignment);

// Concession (Refactored)
const concessionController = require("../controllers/tenant/concessionController");
router.post("/addconcession", auth, loadContext, concessionController.createConcession);
router.get("/getallconcessions", auth, loadContext, concessionController.getAllConcessions);
router.get("/getconcessionById/:id", auth, loadContext, concessionController.getConcessionById);
router.get("/getconcessionsbystudentId/:studentId", auth, loadContext, concessionController.getConcessionsByStudent);
router.put("/updateconcessionById/:id", auth, loadContext, concessionController.updateConcession);
router.delete("/deleteconcessionById/:id", auth, loadContext, concessionController.deleteConcession);

// Transport Fee
const transportFeeController = require("../controllers/tenant/transportFeeController");
router.post("/addtransportfee", auth, loadContext, transportFeeController.createTransportFee);
router.get("/getalltransportfees", auth, loadContext, transportFeeController.getAllTransportFees);
router.get("/gettransportfeeById/:id", auth, loadContext, transportFeeController.getTransportFeeById);
router.get("/gettransportfeesbystudent/:studentId", auth, loadContext, transportFeeController.getTransportFeesByStudent);
router.put("/updatetransportfeeById/:id", auth, loadContext, transportFeeController.updateTransportFee);
router.delete("/deletetransportfeeById/:id", auth, loadContext, transportFeeController.deleteTransportFee);

// Student Fee Summary
const studentFeeSummaryController = require("../controllers/tenant/studentFeeSummaryController");
router.get("/getstudentfeesummary/:studentId", auth, loadContext, studentFeeSummaryController.getStudentFeeSummary);

// Pending Fee Summary
router.get("/getallpendingsummary", auth, loadContext, studentFeeSummaryController.getAllPendingFeeSummary);

// Setup Status
const setupStatusController = require("../controllers/tenant/setupStatus");
router.get("/setupstatus", auth, loadContext, setupStatusController.getStatus);

module.exports = router;
