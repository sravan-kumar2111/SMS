// const nodemailer = require("nodemailer");

// const transporter = nodemailer.createTransport({
//   host: process.env.SMTP_HOST,
//   port: process.env.SMTP_PORT,
//   secure: true, // true for 465, false for 587
//   auth: {
//     user: process.env.SMTP_EMAIL,
//     pass: process.env.SMTP_PASSWORD,
//   },
// });

// exports.sendEmail = async ({ to, subject, html }) => {
//   await transporter.sendMail({
//     from: `"Fyndo Team" <${process.env.SMTP_EMAIL}>`,
//     to,
//     subject,
//     html,
//   });
// };
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,          // mail.privateemail.com
  port: Number(process.env.SMTP_PORT),  // 465
  secure: true,                         // SSL
  auth: {
    user: process.env.SMTP_EMAIL,
    pass: process.env.SMTP_PASSWORD,
  },
  tls: {
    rejectUnauthorized: false, // 🔑 IMPORTANT for private email
  },
});

// Optional: verify SMTP on startup (recommended once)
(async () => {
  try {
    await transporter.verify();
    console.log("✅ Private email SMTP connected");
  } catch (err) {
    console.error("❌ SMTP verification failed:", err.message);
  }
})();

/**
 * ✅ Non-blocking email sender
 */
exports.sendEmail = async ({ to, subject, html }) => {
  try {
    await transporter.sendMail({
      from: `"Fyndo Team" <${process.env.SMTP_EMAIL}>`,
      to,
      subject,
      html,
    });
  } catch (err) {
    console.error("❌ Email sending failed:", err.message);
  }
};
