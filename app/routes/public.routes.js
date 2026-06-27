const express = require("express");
const router = express.Router();
const publicController = require("../controllers/publicController");

router.get("/exam-timetable", publicController.getExamTimetable);

module.exports = router;
