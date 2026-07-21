const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "ExamsTimetable",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      class_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      subject_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      section_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      examnameid: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      exam_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      start_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      end_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      room_no: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      teacher_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      schoolWorkingDayId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      syllabus: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "exams_timetables",
      timestamps: true,
      indexes: [
        {
          fields: ["class_id"],
        },
        {
          fields: ["exam_date"],
        },
        {
          fields: ["examnameid"],
        },
      ],
    }
  );
};
