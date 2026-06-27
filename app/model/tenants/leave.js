const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Leave",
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

      leave_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      start_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      end_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      total_days: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      reason: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      status: {
        type: DataTypes.ENUM("pending", "approved", "rejected"),
        defaultValue: "pending",
      },

      approved_by: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      approved_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "leaves",
      timestamps: true,
      indexes: [
        {
          fields: ["staff_id"],
        },
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};