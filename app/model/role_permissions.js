// models/role_permissions.js
module.exports = (sequelize, DataTypes) => {
  const RolePermissions = sequelize.define(
    "RolePermissions",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      role_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "roles",
          key: "id",
        },
        onDelete: "CASCADE",
      },
      permission_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "permissions",
          key: "id",
        },
        onDelete: "CASCADE",
      },
    },
    {
      tableName: "role_permissions",
      timestamps: true,
      underscored: true,
    }
  );


  return RolePermissions;
};
