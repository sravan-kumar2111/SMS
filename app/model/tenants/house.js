const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "House",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      houseName: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      color: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
    },
    {
      tableName: "houses",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["houseName", "academicYearId"],
        },
      ],
    }
  );
};
