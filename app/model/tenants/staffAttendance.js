const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "StaffAttendance",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      staff_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      status: {
        type: DataTypes.ENUM("present", "absent", "halfday", "leave"),
        allowNull: false,
        defaultValue: "present",
      },

      working_day: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "staff_attendances",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["staff_id", "date"],
        },
        {
          fields: ["school_code"],
        },
        {
          fields: ["status"],
        },
      ],
    }
  );
};
