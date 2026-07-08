const multer = require("multer");
const { uploadFile } = require("../../services/s3Service");

const ALLOWED_TYPES = [
  "image/jpeg", "image/png", "image/gif", "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];
const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

function fileFilter(req, file, cb) {
  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} is not allowed. Allowed: images, PDF, DOC, DOCX, XLS, XLSX`));
  }
}

const storage = multer.memoryStorage();
const base = multer({ storage, limits: { fileSize: MAX_SIZE }, fileFilter });

function s3Wrap(multerFn) {
  return function (req, res, next) {
    multerFn(req, res, (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ status: false, message: "File too large. Maximum size is 10 MB" });
        }
        return res.status(400).json({ status: false, message: err.message });
      }

      const files = [];
      if (req.file) files.push(req.file);
      if (req.files) {
        if (Array.isArray(req.files)) {
          files.push(...req.files);
        } else {
          for (const key of Object.keys(req.files)) {
            files.push(...req.files[key]);
          }
        }
      }

      // Sanitize fieldnames (Postman appends spaces and "[File]" suffix)
      files.forEach(f => { f.fieldname = f.fieldname.replace(/\s*\[File\]\s*$/, '').trim(); });

      console.log("📤 uploadS3 files found:", files.length, files.map(f => ({ fieldname: f.fieldname, name: f.originalname, size: f.size })));
      if (files.length === 0) return next();

      Promise.all(files.map(async (file) => {
        const key = `uploads/${Date.now()}-${file.originalname}`;
        const location = await uploadFile({
          buffer: file.buffer,
          key,
          contentType: file.mimetype,
        });
        file.key = key;
        file.location = location;
        file.filename = key;
        file.path = location;
      }))
        .then(() => {
          console.log("✅ S3 uploads complete");
          next();
        })
        .catch((err) => {
          console.error("❌ S3 upload error:", err.message);
          next(err);
        });
    });
  };
}

module.exports = {
  any: () => s3Wrap(base.any()),
  single: (fieldName) => s3Wrap(base.single(fieldName)),
  fields: (fieldConfig) => s3Wrap(base.fields(fieldConfig)),
  array: (fieldName, maxCount) => s3Wrap(base.array(fieldName, maxCount)),
};
