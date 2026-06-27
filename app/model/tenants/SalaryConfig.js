const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "SalaryConfig",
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
      basic_salary: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      hra: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      transport_allowance: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      other_allowance: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      pf_percentage: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      professional_tax: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      tds: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      effective_from: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
        defaultValue: "ACTIVE",
      },
    },
    {
      tableName: "salary_configs",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["staff_id"],
        },
      ],
    }
  );
};
