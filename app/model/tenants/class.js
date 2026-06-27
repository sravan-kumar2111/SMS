module.exports = (sequelize, DataTypes) => {
  return sequelize.define("Class", {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },

    class_name: {
      type: DataTypes.STRING,
      allowNull: false
    },

    academicYearId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    status: {
      type: DataTypes.ENUM("active", "inactive"),
      defaultValue: "active"
    },

    total_strength: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  }, {
    tableName: "classes",
    timestamps: true
  });
};
 