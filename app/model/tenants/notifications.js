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

      receiver_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      receiver_type: {
        type: DataTypes.ENUM("STUDENT", "PARENT", "STAFF"),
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
        type: DataTypes.STRING,
        allowNull: false,
      },

      priority: {
        type: DataTypes.ENUM("LOW", "MEDIUM", "HIGH", "URGENT"),
        defaultValue: "MEDIUM",
        allowNull: false,
      },

      reference_type: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      reference_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      school_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      is_read: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },

      read_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      created_by: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      tableName: "notifications",
      timestamps: true,
      indexes: [
        { fields: ["receiver_id", "receiver_type"] },
        { fields: ["type"] },
        { fields: ["is_read"] },
        { fields: ["createdAt"] },
      ],
    }
  );
};
