const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Complaint",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      regarding_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      regarding_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      subject: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      category: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      priority: {
        type: DataTypes.ENUM("low", "medium", "high"),
        defaultValue: "medium",
      },

      status: {
        type: DataTypes.ENUM("pending", "investigating", "resolved", "rejected"),
        defaultValue: "pending",
      },

      resolution: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      resolved_by: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      resolved_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "complaints",
      timestamps: true,
      indexes: [
        {
          fields: ["regarding_id"],
        },
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};