const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "StudentTransport",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      studentId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true,
      },
      slabId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      schoolCode: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "student_transports",
      timestamps: true,
      indexes: [
        { fields: ["studentId"] },
        { fields: ["slabId"] },
      ],
    }
  );
};
