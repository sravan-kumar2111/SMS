const fcmService = require("../services/fcm.service");

/**
 * Sends FCM push notifications AND persists notification records for both
 * the assigned teacher and the submitting student when a homework submission
 * is successfully created.
 *
 * Workflow:
 *   1. Fetch Homework, Student, and Teacher (Staff) in parallel
 *   2. Save two Notification rows (teacher + student) so getallnotifications
 *      shows the relevant entry for each role
 *   3. Look up active DeviceToken records for both teacher and student
 *   4. Fire FCM push notifications to every device via Promise.all()
 *
 * Design notes:
 *   - DB writes happen first so notifications are visible in the app
 *     even if FCM delivery fails or Firebase is not configured.
 *   - The entire function is wrapped in try/catch so that a failure here
 *     never propagates back to the caller — the homework submission response
 *     is always returned.
 *   - If no devices are registered the FCM step is skipped silently
 *     (DB records are still created).
 *
 * @param {Object} tenantModels - Multi-tenant Sequelize models from req.tenantModels
 * @param {Object} submission   - The newly created HomeworkSubmission instance
 * @param {Object} authUser     - Decoded JWT from req.user (contains .id used by getNotifications)
 * @returns {Promise<void>}
 */
async function notifyTeacherOfSubmission(tenantModels, submission, authUser) {
  try {
    const { Notification, Homework, Student, Staff, DeviceToken } = tenantModels;

    // ---------------------------------------------------------------
    // 1. Fetch homework + student in parallel
    // ---------------------------------------------------------------
    const [homework, student] = await Promise.all([
      Homework.findByPk(submission.homework_id, {
        attributes: ["id", "title", "teacher_id"],
      }),
      Student.findByPk(submission.student_id, {
        attributes: ["id", "first_name", "last_name"],
      }),
    ]);

    if (!homework || !student) {
      console.warn(
        "HomeworkSubmission notification skipped: homework or student not found"
      );
      return;
    }

    // ---------------------------------------------------------------
    // 2. Fetch the assigned teacher / staff member
    // ---------------------------------------------------------------
    const teacher = await Staff.findByPk(homework.teacher_id, {
      attributes: ["id", "name"],
    });

    if (!teacher) {
      console.warn(
        `HomeworkSubmission notification skipped: teacher (id=${homework.teacher_id}) not found`
      );
      return;
    }

    // ---------------------------------------------------------------
    // 3. Resolve auth IDs — getNotifications filters by req.user.id
    //    (JWT auth ID), not the model UUID. Use the JWT ID when
    //    available so the notification matches the logged-in user.
    // ---------------------------------------------------------------
    const studentAuthId = authUser?.id || student.id;
    const teacherAuthId = teacher.id;

    // ---------------------------------------------------------------
    // 4. Build notification content
    // ---------------------------------------------------------------
    const studentName =
      [student.first_name, student.last_name].filter(Boolean).join(" ") ||
      "A student";

    const title = "Homework Submitted";
    const body = `${studentName} has submitted the homework for "${homework.title}".`;

    const data = {
      type: "HOMEWORK_SUBMITTED",
      reference_id: String(submission.id),
      screen: "homework_submission",
      student_id: String(submission.student_id),
      homework_id: String(submission.homework_id),
    };

    // ---------------------------------------------------------------
    // 5. Persist notifications to DB (teacher + student) in parallel
    // ---------------------------------------------------------------
    const studentTitle = "Homework Submitted";
    const studentBody = `You have submitted the homework for "${homework.title}".`;

    await Promise.all([
      // Notification for the teacher
      Notification.create({
        receiver_id: teacherAuthId,
        receiver_type: "STAFF",
        title,
        message: body,
        type: "HOMEWORK_SUBMITTED",
        priority: "MEDIUM",
        reference_type: "HOMEWORK_SUBMISSION",
        reference_id: submission.id,
        is_read: false,
        created_by: studentAuthId,
      }),
      // Notification for the student (so it appears in their getallnotifications)
      Notification.create({
        receiver_id: studentAuthId,
        receiver_type: "STUDENT",
        title: studentTitle,
        message: studentBody,
        type: "HOMEWORK_SUBMITTED",
        priority: "MEDIUM",
        reference_type: "HOMEWORK_SUBMISSION",
        reference_id: submission.id,
        is_read: false,
        created_by: studentAuthId,
      }),
    ]);

    // ---------------------------------------------------------------
    // 6. Fetch all active FCM tokens for teacher and student in parallel
    // ---------------------------------------------------------------
    const [teacherTokens, studentTokens] = await Promise.all([
      DeviceToken.findAll({
        where: { user_id: teacherAuthId, user_type: "staff", is_active: true },
        attributes: ["fcm_token"],
      }),
      DeviceToken.findAll({
        where: { user_id: studentAuthId, user_type: "student", is_active: true },
        attributes: ["fcm_token"],
      }),
    ]);

    // ---------------------------------------------------------------
    // 7. Send FCM to all devices in parallel
    // ---------------------------------------------------------------
    const fcmPromises = [];

    // Teacher FCM
    const teacherFcmTokens = (teacherTokens || [])
      .map((dt) => dt.fcm_token)
      .filter(Boolean);

    if (teacherFcmTokens.length > 0) {
      fcmPromises.push(
        ...teacherFcmTokens.map((token) =>
          fcmService.sendToToken(token, { title, body }, data)
        )
      );
    }

    // Student FCM
    const studentFcmTokens = (studentTokens || [])
      .map((dt) => dt.fcm_token)
      .filter(Boolean);

    if (studentFcmTokens.length > 0) {
      const studentData = { ...data, receiver: "student" };
      fcmPromises.push(
        ...studentFcmTokens.map((token) =>
          fcmService.sendToToken(
            token,
            { title: studentTitle, body: studentBody },
            studentData
          )
        )
      );
    }

    if (fcmPromises.length > 0) {
      const results = await Promise.all(fcmPromises);
      const successCount = results.filter((r) => r.success).length;
      const failureCount = results.length - successCount;

      console.log(
        `HomeworkSubmission FCM: ` +
          `${successCount} succeeded, ${failureCount} failed ` +
          `(teacher tokens: ${teacherFcmTokens.length}, student tokens: ${studentFcmTokens.length})`
      );
    } else {
      console.warn(
        "HomeworkSubmission FCM skipped: no active tokens for teacher or student"
      );
    }
  } catch (error) {
    // Notification failures must never affect the homework submission response.
    console.error(
      "HomeworkSubmission notification error (non-blocking):",
      error.message
    );
  }
}

module.exports = { notifyTeacherOfSubmission };
