module.exports = (sequelize, DataTypes) => {
  const Announcement = sequelize.define(
    "Announcement",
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
      category: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      publishDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      audience: {
        type: DataTypes.ENUM("parents", "staff"),
        defaultValue: "staff",
      },
      attachments: {
        type: DataTypes.JSONB,
        defaultValue: [],
      },
      status: {
        type: DataTypes.ENUM("draft", "published", "archived"),
        defaultValue: "draft",
      },
      schoolId: {
        type: DataTypes.UUID,
      },
      createdBy: {
        type: DataTypes.UUID,
      },
    },
    {
      tableName: "announcements",
      freezeTableName: true,
      timestamps: true,
    }
  );

  Announcement.associate = (models) => {
    Announcement.belongsTo(models.school, {
      foreignKey: "schoolId",
      as: "school",
    });
  };

  return Announcement;
};
