const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "DeviceToken",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      user_type: {
        type: DataTypes.ENUM("student", "staff", "parent"),
        allowNull: false,
      },

      fcm_token: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      device_type: {
        type: DataTypes.ENUM("android", "ios", "web"),
        allowNull: false,
      },

      device_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },

      last_used_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "device_tokens",
      timestamps: true,
      indexes: [
        { fields: ["user_id", "user_type"] },
        { fields: ["fcm_token"], unique: true },
        { fields: ["is_active"] },
      ],
    }
  );
};
