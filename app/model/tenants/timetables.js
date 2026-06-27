const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Timetable",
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

      section_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      subject_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      teacher_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      period_no: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },

      time_sloat: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      day_of_week: {
        type: DataTypes.ENUM("monday", "tuesday", "wednesday", "thursday", "friday", "saturday"),
        allowNull: false,
      },

      room_no: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      break_start: {
        type: DataTypes.TIME,
        allowNull: true,
      },

      break_end: {
        type: DataTypes.TIME,
        allowNull: true,
      },

      lunch_start: {
        type: DataTypes.TIME,
        allowNull: true,
      },

      lunch_end: {
        type: DataTypes.TIME,
        allowNull: true,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      schoolWorkingDayId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      tableName: "timetables",
      timestamps: true,
      indexes: [
        {
          fields: ["class_id", "section_id", "day_of_week", "period_no"],
        },
      ],
    }
  );
};