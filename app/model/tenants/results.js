const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Result",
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

      exam_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      examName: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      class_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      className: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      subject_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      subjectName: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      academic_year: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      marks: {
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

      absent: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "results",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["student_id", "exam_type", "class_id", "subject_id", "academic_year"],
        },
        {
          fields: ["class_id"],
        },
        {
          fields: ["exam_type"],
        },
        {
          fields: ["academic_year"],
        },
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};
