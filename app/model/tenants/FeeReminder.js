const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FeeReminder",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      message: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      sentVia: {
        type: DataTypes.ENUM("email", "sms", "app", "whatsapp"),
        allowNull: false,
      },
      recipientType: {
        type: DataTypes.ENUM("all", "parents", "students"),
        allowNull: false,
      },
      sentDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      schoolCode: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "fee_reminders",
      timestamps: true,
      indexes: [
        { fields: ["schoolCode"] },
      ],
    }
  );
};
