const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Mark",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      student_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      exam_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      rollNumber: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      subject_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      class_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      section_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      marks_obtained: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },

      max_marks: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },

      grade: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      is_absent: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },

      is_published: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },

      published_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "marks",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["student_id", "exam_id", "subject_id"],
        },
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};