const { ContactUs } = require("../model");
const nodemailer = require("nodemailer");

exports.createContactUs = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      company,
      teamSize,
      jobTitle,
      phone,
      industry,
      message,
      interestedIn,
    } = req.body;

    // 🔍 Validate required fields
    if (
      !firstName || !lastName || !email || !company || !teamSize ||
      !jobTitle || !phone || !industry || !message || !interestedIn
    ) {
      return res.status(400).json({ message: "All fields are required!" });
    }

    // 💾 Save to DB
    const contactData = await ContactUs.create({
      firstName,
      lastName,
      email,
      company,
      teamSize,
      jobTitle,
      phone,
      industry,
      message,
      interestedIn, // ARRAY of strings
    });

    // 📧 Email Transporter
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.SMTP_EMAIL,     // Gmail
        pass: process.env.SMTP_PASSWORD,  // App Password
      },
    });

    // 📩 Admin Email Format
    const mailOptions = {
      from: `"Fyndo Contact" <your-email@gmail.com>`,
      to: "priya.j@fyndo.ai", // Receiver (Admin)
      subject: "📨 New Contact Request Received",
     html: `
  <h2>New Contact Form Submission</h2>
  <p><strong>Name:</strong> ${firstName} ${lastName}</p>
  <p><strong>Email:</strong> ${email}</p>
  <p><strong>Company:</strong> ${company}</p>
  <p><strong>Team Size:</strong> ${teamSize}</p>
  <p><strong>Job Title:</strong> ${jobTitle}</p>
  <p><strong>Phone:</strong> ${phone}</p>
  <p><strong>Industry:</strong> ${industry}</p>
  <p><strong>Message:</strong> ${message}</p>

  <p><strong>Interested In:</strong></p>
  <ul>
    ${interestedIn.map(item => `<li>${item}</li>`).join("")}
  </ul>
`,

    };

    await transporter.sendMail(mailOptions);

    return res.status(201).json({
      message: "Submitted successfully & email sent!",
      data: contactData,
    });

  } catch (error) {
    console.error("ContactUs Error:", error);
    return res.status(500).json({
      message: "Internal Server Error",
      error: error.message,
    });
  }
};
