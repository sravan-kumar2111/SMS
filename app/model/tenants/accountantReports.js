const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "AccountantReport",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      reportType: {
        type: DataTypes.ENUM("monthly", "defaulters", "reconciliation", "annual", "payroll", "ledger"),
        allowNull: false,
      },

      asOfDate: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      classFilter: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      minOverdue: {
        type: DataTypes.ENUM("7+ Days", "15+ Days", "30+ Days"),
        allowNull: true,
      },

      includeColumns: {
        type: DataTypes.JSON,
        allowNull: true,
      },

      format: {
        type: DataTypes.ENUM("PDF", "Excel"),
        allowNull: false,
      },

      sendTo: {
        type: DataTypes.JSON,
        allowNull: true,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      tableName: "accountant_reports",
      timestamps: true,
      indexes: [
        {
          fields: ["school_code"],
        },
        {
          fields: ["academicYearId"],
        },
      ],
    }
  );
};
