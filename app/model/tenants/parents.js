module.exports = (sequelize, DataTypes) => {
  return sequelize.define("Parent", {
 
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
 
    parent_name: {
      type: DataTypes.STRING,
      allowNull: true
    },
 
    relation: {
      type: DataTypes.STRING // Father, Mother, Guardian
    },
 
    occupation: {
      type: DataTypes.STRING
    },
 
    // 🔹 Contact Info
    email: {
      type: DataTypes.STRING,
      validate: {
        isEmail: true
      }
    },
 
    phone: {
      type: DataTypes.STRING,
      allowNull: true
    },
 
    students: {
      type: DataTypes.ARRAY(DataTypes.UUID), // Array of student IDs
      allowNull: true
    },

    address: {
      type: DataTypes.TEXT
    },
 
    // 🔹 Multi-tenant support
    school_id: {
      type: DataTypes.STRING,
      allowNull: false
    },
 
    // 🔹 Status
    // OTP fields
    otp: {
      type: DataTypes.STRING,
      allowNull: true
    },

    otp_expiry: {
      type: DataTypes.DATE,
      allowNull: true
    },

    status: {
      type: DataTypes.ENUM("inactive", "active"),
      defaultValue: "active"
    }
 
  }, {
    tableName: "parents",
    timestamps: true
  });
};
 