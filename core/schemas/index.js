const Joi = require("joi");

const uuid = Joi.string().uuid();
const page = Joi.number().integer().min(1).default(1);
const limit = Joi.number().integer().min(1).max(100).default(20);

const studentCreate = Joi.object({
  first_name: Joi.string().trim().min(1).max(100).required(),
  last_name: Joi.string().trim().max(100).allow("", null),
  gender: Joi.string().valid("male", "female", "other").required(),
  date_of_birth: Joi.date().iso().allow(null),
  blood_group: Joi.string().valid("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-").allow(null),
  address: Joi.string().allow("", null),
  photo: Joi.string().allow("", null),
  class_id: uuid.allow(null),
  sectionId: uuid.allow(null),
  roll_number: Joi.string().trim().min(1).max(50).required(),
  admission_number: Joi.string().trim().max(50).allow("", null),
  admission_date: Joi.date().iso().allow(null),
  school_code: Joi.string().trim().min(1).max(50).required(),
  academicYearId: uuid.allow(null),
});

const studentBulkCreate = Joi.object({
  school_id: uuid.allow(null),
  students: Joi.array().items(studentCreate).min(1),
});

const studentUpdate = Joi.object({
  first_name: Joi.string().trim().min(1).max(100),
  last_name: Joi.string().trim().max(100).allow("", null),
  gender: Joi.string().valid("male", "female", "other"),
  date_of_birth: Joi.date().iso().allow(null),
  blood_group: Joi.string().valid("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-").allow(null),
  address: Joi.string().allow("", null),
  photo: Joi.string().allow("", null),
  class_id: uuid.allow(null),
  sectionId: uuid.allow(null),
  roll_number: Joi.string().trim().max(50),
  admission_number: Joi.string().trim().max(50).allow("", null),
  admission_date: Joi.date().iso().allow(null),
  school_code: Joi.string().trim().max(50),
  academicYearId: uuid.allow(null),
});

const classCreate = Joi.object({
  class_name: Joi.string().trim().min(1).max(100).required(),
  academicYearId: uuid.allow(null),
  total_strength: Joi.number().integer().min(0).default(0),
});

const staffCreate = Joi.object({
  first_name: Joi.string().trim().min(1).max(100).required(),
  last_name: Joi.string().trim().max(100).allow("", null),
  email: Joi.string().email().allow("", null),
  phone: Joi.string().trim().max(20).allow("", null),
  gender: Joi.string().valid("male", "female", "other"),
  role: Joi.string().trim().max(100),
  department_id: uuid.allow(null),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).max(128).required(),
});

const pagination = Joi.object({
  page,
  limit,
  sort: Joi.string().default("createdAt"),
  order: Joi.string().valid("ASC", "DESC").default("DESC"),
});

const academicYearSchema = Joi.object({
  yearName: Joi.string().trim().min(1).max(50).required(),
  startDate: Joi.date().iso().required(),
  endDate: Joi.date().iso().greater(Joi.ref("startDate")).required(),
});

module.exports = {
  studentCreate,
  studentBulkCreate,
  studentUpdate,
  classCreate,
  staffCreate,
  loginSchema,
  pagination,
  academicYearSchema,
};
