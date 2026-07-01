const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Payroll",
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

      pf_percentage: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },

      hra: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },

      professional_tax: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },

      transport_allowance: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },

      tds_monthly: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },

      other_allowance: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },

      salary: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },

      effective_from: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      tableName: "payrolls",
      timestamps: true,
      indexes: [
        {
          fields: ["staff_id"],
        },
        {
          fields: ["academicYearId"],
        },
      ],
    }
  );
};