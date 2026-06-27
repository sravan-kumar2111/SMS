const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FeeStructure",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      feeHeadId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      classId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      sectionId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      amount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      dueDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      isMandatory: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
      applicableTo: {
        type: DataTypes.ENUM("ALL_STUDENTS", "SELECTED_STUDENTS"),
        defaultValue: "ALL_STUDENTS",
      },
      allowConcession: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
      concessionTypes: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        defaultValue: [],
      },
      billingCycle: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
        defaultValue: "ACTIVE",
      },
    },
    {
      tableName: "fee_structures",
      timestamps: true,
    }
  );
};
