module.exports = (sequelize, DataTypes) => {
  return sequelize.define("ParentStudent", {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    parentId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "parents", key: "id" },
      onDelete: "CASCADE",
    },
    studentId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "students", key: "id" },
      onDelete: "CASCADE",
    },
  }, {
    tableName: "parent_students",
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ["parentId", "studentId"],
      },
    ],
  });
};
