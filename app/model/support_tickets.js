module.exports = (sequelize, DataTypes) => {
  const SupportTicket = sequelize.define(
    "SupportTicket",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      subject: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      category: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      contactNumber: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      priority: {
        type: DataTypes.ENUM("low", "medium", "high", "urgent"),
        defaultValue: "medium",
      },
      description: {
        type: DataTypes.TEXT,
      },
      attachments: {
        type: DataTypes.JSONB,
        defaultValue: [],
      },
      status: {
        type: DataTypes.ENUM("open", "in_progress", "resolved", "closed"),
        defaultValue: "open",
      },
      schoolId: {
        type: DataTypes.UUID,
      },
      createdBy: {
        type: DataTypes.UUID,
      },
      assignedTo: {
        type: DataTypes.UUID,
      },
      resolvedAt: {
        type: DataTypes.DATE,
      },
    },
    {
      tableName: "support_tickets",
      freezeTableName: true,
      timestamps: true,
    }
  );

  SupportTicket.associate = (models) => {
    SupportTicket.belongsTo(models.school, {
      foreignKey: "schoolId",
      as: "school",
    });
  };

  return SupportTicket;
};
