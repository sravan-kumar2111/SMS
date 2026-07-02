async function preview(sourceAyId, models) {
  const { Exam, ExamsTimetable } = models;
  const examCount = await Exam.count({ where: { academicYearId: sourceAyId } });
  const scheduleCount = await ExamsTimetable.count({ where: { academicYearId: sourceAyId } });
  return { exam_types: examCount, exam_schedules: scheduleCount };
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { Exam, ExamsTimetable } = models;

  // Copy exam types
  const exams = await Exam.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existingExams = await Exam.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "exam_name"],
    raw: true,
    transaction,
  });
  const existingExamsByName = new Map(existingExams.map((e) => [e.exam_name, e.id]));

  const examIdMap = {};
  for (const exam of exams) {
    const oldId = exam.id;

    const alreadyCarried = existingExamsByName.get(exam.exam_name);
    if (alreadyCarried) {
      examIdMap[oldId] = alreadyCarried;
      continue;
    }

    const newRecord = {
      exam_name: exam.exam_name,
      academicYearId: targetAyId,
    };
    const created = await Exam.create(newRecord, { transaction });
    examIdMap[oldId] = created.id;
  }

  // Copy exam schedules (templates only - no results/attendance)
  const schedules = await ExamsTimetable.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existingSchedules = await ExamsTimetable.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "class_id", "section_id", "examnameid", "subject_id"],
    raw: true,
    transaction,
  });
  const existingSchedulesByKey = new Map(
    existingSchedules.map((s) => [`${s.class_id}|${s.section_id}|${s.examnameid}|${s.subject_id}`, s.id])
  );

  for (const s of schedules) {
    const oldClassId = s.class_id;
    const oldSectionId = s.section_id;
    const oldExamNameId = s.examnameid;
    const newClassId = idMap[`class:${oldClassId}`] || oldClassId;
    const newSectionId = idMap[`section:${oldSectionId}`] || oldSectionId;
    const newExamNameId = examIdMap[oldExamNameId] || oldExamNameId;

    const key = `${newClassId}|${newSectionId}|${newExamNameId}|${s.subject_id}`;
    if (existingSchedulesByKey.has(key)) {
      continue;
    }

    const newRecord = {
      class_id: newClassId,
      subject_id: s.subject_id,
      section_id: newSectionId,
      examnameid: newExamNameId,
      exam_date: s.exam_date,
      start_time: s.start_time,
      end_time: s.end_time,
      room_no: s.room_no,
      academicYearId: targetAyId,
      teacher_id: s.teacher_id,
      schoolWorkingDayId: null,
    };
    await ExamsTimetable.create(newRecord, { transaction });
  }
}

async function alreadyCarried(targetAyId, models, moduleKey) {
  const { Exam, ExamsTimetable } = models;
  if (moduleKey === "exam_schedules") {
    return (await ExamsTimetable.count({ where: { academicYearId: targetAyId } })) > 0;
  }
  return (await Exam.count({ where: { academicYearId: targetAyId } })) > 0;
}

module.exports = { preview, execute, alreadyCarried };
