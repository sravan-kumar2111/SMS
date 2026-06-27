const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Report",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      reportype: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      from: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      to: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      class_id: {
        type: DataTypes.UUID,
        allowNull: true,
        field: "class",
      },
      section_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      academic_year_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      format: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      emailreport: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      data: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName: "reports",
      timestamps: true,
      indexes: [
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};
