module.exports = (sequelize, DataTypes) => {
  const MarketingAttendance = sequelize.define("marketing_attendance", {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    marketing_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },

    status: {
      type: DataTypes.ENUM("present", "absent", "late", "half-day"),
      defaultValue: "present",
    },

    marked_by: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    remarks: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: "marketing_attendance",
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ["marketing_id", "date"],
      },
    ],
  });

  return MarketingAttendance;
};
