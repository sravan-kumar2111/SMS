const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Notification",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      recipient_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      recipient_type: {
        type: DataTypes.ENUM("student", "staff", "parent"),
        allowNull: false,
      },

      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      message: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      type: {
        type: DataTypes.ENUM("info", "alert", "reminder", "announcement"),
        defaultValue: "info",
      },

      is_read: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },

      read_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "notifications",
      timestamps: true,
      indexes: [
        {
          fields: ["recipient_id", "recipient_type"],
        },
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};