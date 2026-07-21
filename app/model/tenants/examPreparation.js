const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "ExamPreparation",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      exam_timetable_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      subject_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      class_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      section_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      teacher_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      school_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      syllabus_topics: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: [],
      },
      completed_topics: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: [],
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "PENDING",
        validate: {
          isIn: [["PENDING", "IN_PROGRESS", "COMPLETED"]],
        },
      },
      prep_start_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      prep_end_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      total_hours_planned: {
        type: DataTypes.FLOAT,
        allowNull: true,
        defaultValue: 0,
      },
      total_hours_spent: {
        type: DataTypes.FLOAT,
        allowNull: true,
        defaultValue: 0,
      },
      remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      created_by: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      tableName: "exam_preparations",
      timestamps: true,
      indexes: [
        { fields: ["exam_timetable_id"] },
        { fields: ["class_id"] },
        { fields: ["subject_id"] },
        { fields: ["teacher_id"] },
        { fields: ["status"] },
        { fields: ["academicYearId"] },
      ],
    }
  );
};
