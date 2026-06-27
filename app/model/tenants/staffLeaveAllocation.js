const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "StaffLeaveAllocation",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      leave_type: {
        type: DataTypes.ENUM("casual", "sick", "personal", "emergency"),
        allowNull: false,
      },
      allocated_days: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "staff_leave_allocations",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["leave_type", "academicYearId"],
        },
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};
