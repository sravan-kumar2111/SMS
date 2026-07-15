const NOTIFICATION_TYPES = {
  ATTENDANCE_PRESENT: "ATTENDANCE_PRESENT",
  ATTENDANCE_ABSENT: "ATTENDANCE_ABSENT",
  ATTENDANCE_LATE: "ATTENDANCE_LATE",
  ATTENDANCE_UPDATED: "ATTENDANCE_UPDATED",

  HOMEWORK_CREATED: "HOMEWORK_CREATED",
  HOMEWORK_UPDATED: "HOMEWORK_UPDATED",
  HOMEWORK_DUE_TOMORROW: "HOMEWORK_DUE_TOMORROW",
  HOMEWORK_GRADED: "HOMEWORK_GRADED",

  EXAM_SCHEDULE_PUBLISHED: "EXAM_SCHEDULE_PUBLISHED",
  EXAM_TOMORROW_REMINDER: "EXAM_TOMORROW_REMINDER",
  RESULTS_PUBLISHED: "RESULTS_PUBLISHED",

  FEE_DUE_REMINDER: "FEE_DUE_REMINDER",
  PAYMENT_SUCCESSFUL: "PAYMENT_SUCCESSFUL",
  RECEIPT_GENERATED: "RECEIPT_GENERATED",

  ANNOUNCEMENT_NEW: "ANNOUNCEMENT_NEW",
  ANNOUNCEMENT_IMPORTANT: "ANNOUNCEMENT_IMPORTANT",
  ANNOUNCEMENT_EMERGENCY: "ANNOUNCEMENT_EMERGENCY",

  CIRCULAR_NEW: "CIRCULAR_NEW",

  TIMETABLE_UPDATED: "TIMETABLE_UPDATED",

  STUDY_MATERIAL_UPLOADED: "STUDY_MATERIAL_UPLOADED",

  LEAVE_REQUEST: "LEAVE_REQUEST",
  LEAVE_APPROVED: "LEAVE_APPROVED",
  LEAVE_REJECTED: "LEAVE_REJECTED",
  LEAVE_APPLIED: "LEAVE_APPLIED", // Legacy alias

  EVENT_ANNUAL_DAY: "EVENT_ANNUAL_DAY",
  EVENT_SPORTS_DAY: "EVENT_SPORTS_DAY",
  EVENT_HOLIDAY: "EVENT_HOLIDAY",
  EVENT_MEETING: "EVENT_MEETING",

  TRANSPORT_DELAYED: "TRANSPORT_DELAYED",
  TRANSPORT_ARRIVED: "TRANSPORT_ARRIVED",
  TRANSPORT_ROUTE_CHANGED: "TRANSPORT_ROUTE_CHANGED",

  LIBRARY_BOOK_ISSUED: "LIBRARY_BOOK_ISSUED",
  LIBRARY_RETURN_REMINDER: "LIBRARY_RETURN_REMINDER",
  LIBRARY_FINE_DUE: "LIBRARY_FINE_DUE",

  STAFF_SALARY_CREDITED: "STAFF_SALARY_CREDITED",
  STAFF_PAYSLIP_GENERATED: "STAFF_PAYSLIP_GENERATED",
  STAFF_LEAVE_APPROVED: "STAFF_LEAVE_APPROVED",

  PARENT_PTM_SCHEDULED: "PARENT_PTM_SCHEDULED",
  PARENT_PERFORMANCE_UPDATE: "PARENT_PERFORMANCE_UPDATE",
  PARENT_HOMEWORK_ASSIGNED: "PARENT_HOMEWORK_ASSIGNED",
  PARENT_HOMEWORK_PUBLISHED: "PARENT_HOMEWORK_PUBLISHED",
};

const NOTIFICATION_MODULES = {
  ATTENDANCE: "ATTENDANCE",
  HOMEWORK: "HOMEWORK",
  EXAM: "EXAM",
  FEE: "FEE",
  ANNOUNCEMENT: "ANNOUNCEMENT",
  CIRCULAR: "CIRCULAR",
  TIMETABLE: "TIMETABLE",
  STUDY_MATERIAL: "STUDY_MATERIAL",
  LEAVE: "LEAVE",
  EVENT: "EVENT",
  TRANSPORT: "TRANSPORT",
  LIBRARY: "LIBRARY",
  STAFF: "STAFF",
  PARENT: "PARENT",
};

function buildTemplate(title, body, type, module, action, entity_id) {
  return {
    notification: { title, body },
    data: {
      type,
      module,
      action,
      entity_id: String(entity_id || ""),
      timestamp: new Date().toISOString(),
    },
  };
}

const templates = {
  // ===========================
  // 1. ATTENDANCE
  // ===========================
  attendancePresent: (studentName, date, className) =>
    buildTemplate(
      "✅ Attendance Marked",
      `${studentName} is marked present for ${date} in ${className}.`,
      NOTIFICATION_TYPES.ATTENDANCE_PRESENT,
      NOTIFICATION_MODULES.ATTENDANCE,
      "CREATE"
    ),

  attendanceAbsent: (studentName, date, className) =>
    buildTemplate(
      "⚠️ Absence Recorded",
      `${studentName} is marked absent for ${date} in ${className}.`,
      NOTIFICATION_TYPES.ATTENDANCE_ABSENT,
      NOTIFICATION_MODULES.ATTENDANCE,
      "CREATE"
    ),

  attendanceLate: (studentName, date, className) =>
    buildTemplate(
      "🕐 Late Attendance",
      `${studentName} arrived late for ${date} in ${className}.`,
      NOTIFICATION_TYPES.ATTENDANCE_LATE,
      NOTIFICATION_MODULES.ATTENDANCE,
      "CREATE"
    ),

  attendanceUpdated: (studentName, date, status) =>
    buildTemplate(
      "📋 Attendance Updated",
      `Attendance for ${studentName} on ${date} updated to ${status}.`,
      NOTIFICATION_TYPES.ATTENDANCE_UPDATED,
      NOTIFICATION_MODULES.ATTENDANCE,
      "UPDATE"
    ),

  // ===========================
  // 2. HOMEWORK
  // ===========================
  homeworkCreated: (subjectName, title, className, dueDate) =>
    buildTemplate(
      "📚 New Homework Assigned",
      `${subjectName}: ${title} for ${className}. Due: ${dueDate}.`,
      NOTIFICATION_TYPES.HOMEWORK_CREATED,
      NOTIFICATION_MODULES.HOMEWORK,
      "CREATE"
    ),

  homeworkUpdated: (subjectName, title) =>
    buildTemplate(
      "📝 Homework Updated",
      `${subjectName}: ${title} has been updated.`,
      NOTIFICATION_TYPES.HOMEWORK_UPDATED,
      NOTIFICATION_MODULES.HOMEWORK,
      "UPDATE"
    ),

  homeworkDueTomorrow: (subjectName, title) =>
    buildTemplate(
      "⏰ Homework Due Tomorrow",
      `${subjectName}: ${title} is due tomorrow. Please complete it.`,
      NOTIFICATION_TYPES.HOMEWORK_DUE_TOMORROW,
      NOTIFICATION_MODULES.HOMEWORK,
      "REMINDER"
    ),

  homeworkGraded: (subjectName, title, marks) =>
    buildTemplate(
      "✅ Homework Graded",
      `${subjectName}: ${title} has been graded. Marks: ${marks}.`,
      NOTIFICATION_TYPES.HOMEWORK_GRADED,
      NOTIFICATION_MODULES.HOMEWORK,
      "UPDATE"
    ),

  // ===========================
  // 3. EXAMS
  // ===========================
  examSchedulePublished: (examName, startDate, endDate) =>
    buildTemplate(
      "📅 Exam Schedule Published",
      `${examName} schedule is out. ${startDate} to ${endDate}.`,
      NOTIFICATION_TYPES.EXAM_SCHEDULE_PUBLISHED,
      NOTIFICATION_MODULES.EXAM,
      "CREATE"
    ),

  examTomorrowReminder: (examName, subjectName) =>
    buildTemplate(
      "🔔 Exam Tomorrow",
      `You have ${subjectName} exam tomorrow under ${examName}. Prepare well!`,
      NOTIFICATION_TYPES.EXAM_TOMORROW_REMINDER,
      NOTIFICATION_MODULES.EXAM,
      "REMINDER"
    ),

  resultsPublished: (examName, className) =>
    buildTemplate(
      "📊 Results Published",
      `Results for ${examName} (${className}) are now available.`,
      NOTIFICATION_TYPES.RESULTS_PUBLISHED,
      NOTIFICATION_MODULES.EXAM,
      "UPDATE"
    ),

  // ===========================
  // 4. FEES
  // ===========================
  feeDueReminder: (studentName, feeType, amount, dueDate) =>
    buildTemplate(
      "💰 Fee Due Reminder",
      `${studentName}'s ${feeType} of ₹${amount} is due by ${dueDate}.`,
      NOTIFICATION_TYPES.FEE_DUE_REMINDER,
      NOTIFICATION_MODULES.FEE,
      "REMINDER"
    ),

  paymentSuccessful: (studentName, amount, feeType) =>
    buildTemplate(
      "✅ Payment Successful",
      `₹${amount} payment received for ${studentName}'s ${feeType}.`,
      NOTIFICATION_TYPES.PAYMENT_SUCCESSFUL,
      NOTIFICATION_MODULES.FEE,
      "CREATE"
    ),

  receiptGenerated: (studentName, receiptNo, amount) =>
    buildTemplate(
      "🧾 Receipt Generated",
      `Receipt #${receiptNo} generated for ₹${amount} (${studentName}).`,
      NOTIFICATION_TYPES.RECEIPT_GENERATED,
      NOTIFICATION_MODULES.FEE,
      "CREATE"
    ),

  // ===========================
  // 5. ANNOUNCEMENTS
  // ===========================
  announcementNew: (title, schoolName) =>
    buildTemplate(
      "📢 New Announcement",
      `${schoolName}: ${title}`,
      NOTIFICATION_TYPES.ANNOUNCEMENT_NEW,
      NOTIFICATION_MODULES.ANNOUNCEMENT,
      "CREATE"
    ),

  announcementImportant: (title, schoolName) =>
    buildTemplate(
      "❗ Important Notice",
      `${schoolName}: ${title}`,
      NOTIFICATION_TYPES.ANNOUNCEMENT_IMPORTANT,
      NOTIFICATION_MODULES.ANNOUNCEMENT,
      "CREATE"
    ),

  announcementEmergency: (title, schoolName) =>
    buildTemplate(
      "🚨 Emergency Notice",
      `${schoolName}: ${title}`,
      NOTIFICATION_TYPES.ANNOUNCEMENT_EMERGENCY,
      NOTIFICATION_MODULES.ANNOUNCEMENT,
      "CREATE"
    ),

  // ===========================
  // 6. CIRCULAR
  // ===========================
  circularNew: (title, schoolName) =>
    buildTemplate(
      "📄 New Circular",
      `${schoolName}: ${title}`,
      NOTIFICATION_TYPES.CIRCULAR_NEW,
      NOTIFICATION_MODULES.CIRCULAR,
      "CREATE"
    ),

  // ===========================
  // 7. TIMETABLE
  // ===========================
  timetableUpdated: (className, sectionName) =>
    buildTemplate(
      "🗓️ Timetable Updated",
      `The timetable for ${className} - ${sectionName} has been updated.`,
      NOTIFICATION_TYPES.TIMETABLE_UPDATED,
      NOTIFICATION_MODULES.TIMETABLE,
      "UPDATE"
    ),

  // ===========================
  // 8. STUDY MATERIAL
  // ===========================
  studyMaterialUploaded: (subjectName, title, className) =>
    buildTemplate(
      "📖 New Study Material",
      `${subjectName}: ${title} uploaded for ${className}.`,
      NOTIFICATION_TYPES.STUDY_MATERIAL_UPLOADED,
      NOTIFICATION_MODULES.STUDY_MATERIAL,
      "CREATE"
    ),

  // ===========================
  // 9. LEAVE
  // ===========================
  leaveRequest: (staffName, staffRole, leaveType, fromDate, toDate) =>
    buildTemplate(
      "📝 New Leave Request",
      `${staffName} (${staffRole}) has submitted a ${leaveType} leave request.\n\nFrom: ${fromDate}\n\nTo: ${toDate}\n\nPlease review the request.`,
      NOTIFICATION_TYPES.LEAVE_REQUEST,
      NOTIFICATION_MODULES.LEAVE,
      "CREATE"
    ),

  leaveApproved: (staffName, leaveType, fromDate, toDate) =>
    buildTemplate(
      "✅ Leave Approved",
      `Your ${leaveType} leave request has been approved.`,
      NOTIFICATION_TYPES.LEAVE_APPROVED,
      NOTIFICATION_MODULES.LEAVE,
      "UPDATE"
    ),

  leaveRejected: (staffName, leaveType, reason) =>
    buildTemplate(
      "❌ Leave Rejected",
      `Your ${leaveType} leave request has been rejected.\n\nReason: ${reason || "No reason provided"}`,
      NOTIFICATION_TYPES.LEAVE_REJECTED,
      NOTIFICATION_MODULES.LEAVE,
      "UPDATE"
    ),

  // Legacy alias for backward compatibility
  leaveApplied: (staffName, leaveType, fromDate, toDate) =>
    buildTemplate(
      "📝 New Leave Request",
      `${staffName} has submitted a ${leaveType} leave request.\n\nFrom: ${fromDate}\n\nTo: ${toDate}\n\nPlease review the request.`,
      NOTIFICATION_TYPES.LEAVE_REQUEST,
      NOTIFICATION_MODULES.LEAVE,
      "CREATE"
    ),

  // ===========================
  // 10. EVENTS
  // ===========================
  eventAnnualDay: (eventName, date, venue) =>
    buildTemplate(
      "🎉 Annual Day",
      `${eventName} on ${date} at ${venue}. Be there!`,
      NOTIFICATION_TYPES.EVENT_ANNUAL_DAY,
      NOTIFICATION_MODULES.EVENT,
      "CREATE"
    ),

  eventSportsDay: (eventName, date, venue) =>
    buildTemplate(
      "🏆 Sports Day",
      `${eventName} on ${date} at ${venue}. Participate and have fun!`,
      NOTIFICATION_TYPES.EVENT_SPORTS_DAY,
      NOTIFICATION_MODULES.EVENT,
      "CREATE"
    ),

  eventHoliday: (holidayName, date) =>
    buildTemplate(
      "🌴 Holiday Notice",
      `${holidayName} on ${date}. School will remain closed.`,
      NOTIFICATION_TYPES.EVENT_HOLIDAY,
      NOTIFICATION_MODULES.EVENT,
      "CREATE"
    ),

  eventMeeting: (meetingTitle, date, time, venue) =>
    buildTemplate(
      "🤝 Meeting Scheduled",
      `${meetingTitle} on ${date} at ${time}, ${venue}.`,
      NOTIFICATION_TYPES.EVENT_MEETING,
      NOTIFICATION_MODULES.EVENT,
      "CREATE"
    ),

  // ===========================
  // 11. TRANSPORT
  // ===========================
  transportDelayed: (routeName, delayMinutes) =>
    buildTemplate(
      "🚌 Bus Delayed",
      `Bus on route ${routeName} is delayed by ~${delayMinutes} minutes.`,
      NOTIFICATION_TYPES.TRANSPORT_DELAYED,
      NOTIFICATION_MODULES.TRANSPORT,
      "UPDATE"
    ),

  transportArrived: (routeName) =>
    buildTemplate(
      "🚌 Bus Arrived",
      `Bus on route ${routeName} has arrived at the stop.`,
      NOTIFICATION_TYPES.TRANSPORT_ARRIVED,
      NOTIFICATION_MODULES.TRANSPORT,
      "UPDATE"
    ),

  transportRouteChanged: (routeName, newRoute) =>
    buildTemplate(
      "🔄 Route Changed",
      `Bus route ${routeName} has been changed to ${newRoute}.`,
      NOTIFICATION_TYPES.TRANSPORT_ROUTE_CHANGED,
      NOTIFICATION_MODULES.TRANSPORT,
      "UPDATE"
    ),

  // ===========================
  // 12. LIBRARY
  // ===========================
  libraryBookIssued: (studentName, bookName, dueDate) =>
    buildTemplate(
      "📚 Book Issued",
      `"${bookName}" issued to ${studentName}. Return by ${dueDate}.`,
      NOTIFICATION_TYPES.LIBRARY_BOOK_ISSUED,
      NOTIFICATION_MODULES.LIBRARY,
      "CREATE"
    ),

  libraryReturnReminder: (studentName, bookName, dueDate) =>
    buildTemplate(
      "⏰ Return Reminder",
      `"${bookName}" is due for return by ${dueDate}.`,
      NOTIFICATION_TYPES.LIBRARY_RETURN_REMINDER,
      NOTIFICATION_MODULES.LIBRARY,
      "REMINDER"
    ),

  libraryFineDue: (studentName, bookName, fineAmount) =>
    buildTemplate(
      "💸 Fine Due",
      `${studentName} has a fine of ₹${fineAmount} for "${bookName}".`,
      NOTIFICATION_TYPES.LIBRARY_FINE_DUE,
      NOTIFICATION_MODULES.LIBRARY,
      "UPDATE"
    ),

  // ===========================
  // 13. STAFF
  // ===========================
  staffSalaryCredited: (staffName, amount, month) =>
    buildTemplate(
      "💰 Salary Credited",
      `₹${amount} credited to ${staffName}'s account for ${month}.`,
      NOTIFICATION_TYPES.STAFF_SALARY_CREDITED,
      NOTIFICATION_MODULES.STAFF,
      "CREATE"
    ),

  staffPayslipGenerated: (staffName, month) =>
    buildTemplate(
      "🧾 Payslip Generated",
      `Payslip for ${staffName} (${month}) is ready.`,
      NOTIFICATION_TYPES.STAFF_PAYSLIP_GENERATED,
      NOTIFICATION_MODULES.STAFF,
      "CREATE"
    ),

  staffLeaveApproved: (staffName, leaveType, fromDate, toDate) =>
    buildTemplate(
      "✅ Leave Approved",
      `${staffName}'s ${leaveType} leave (${fromDate} to ${toDate}) is approved.`,
      NOTIFICATION_TYPES.STAFF_LEAVE_APPROVED,
      NOTIFICATION_MODULES.STAFF,
      "UPDATE"
    ),

  // ===========================
  // 14. PARENT
  // ===========================
  parentPTMScheduled: (studentName, date, time, venue) =>
    buildTemplate(
      "🤝 PTM Scheduled",
      `Parent-Teacher Meeting for ${studentName} on ${date} at ${time}, ${venue}.`,
      NOTIFICATION_TYPES.PARENT_PTM_SCHEDULED,
      NOTIFICATION_MODULES.PARENT,
      "CREATE"
    ),

  parentPerformanceUpdate: (studentName, examName, summary) =>
    buildTemplate(
      "📊 Performance Update",
      `${studentName}'s ${examName} performance: ${summary}.`,
      NOTIFICATION_TYPES.PARENT_PERFORMANCE_UPDATE,
      NOTIFICATION_MODULES.PARENT,
      "UPDATE"
    ),

  parentHomeworkAssigned: (studentName, subjectName, title, dueDate, teacherName) =>
    buildTemplate(
      "📚 Homework for Your Child",
      `${studentName} has new homework in ${subjectName}: ${title}. Due: ${dueDate}. Teacher: ${teacherName}`,
      NOTIFICATION_TYPES.PARENT_HOMEWORK_ASSIGNED,
      NOTIFICATION_MODULES.HOMEWORK,
      "CREATE"
    ),

  parentHomeworkPublished: (studentName, subjectName, title, dueDate, teacherName) =>
    buildTemplate(
      "📚 Homework Published",
      `New homework published for ${studentName} in ${subjectName}: ${title}. Due: ${dueDate}. Teacher: ${teacherName}`,
      NOTIFICATION_TYPES.PARENT_HOMEWORK_PUBLISHED,
      NOTIFICATION_MODULES.HOMEWORK,
      "CREATE"
    ),
};

module.exports = {
  NOTIFICATION_TYPES,
  NOTIFICATION_MODULES,
  templates,
};
