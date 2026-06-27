const { Demo } = require("../model");
const nodemailer = require("nodemailer");

exports.createDemo = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      company,
      organizationSize,
      country,
      challenges,
    } = req.body;

    if (
      !firstName ||
      !lastName ||
      !email ||
      !company ||
      !organizationSize ||
      !country ||
      !challenges
    ) {
      return res.status(400).json({ message: "All fields are required!" });
    }

    // Save to DB
    const demoData = await Demo.create({
      firstName,
      lastName,
      email,
      company,
      organizationSize,
      country,
      challenges,
    });

   
    // Email Transporter Settings
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.SMTP_EMAIL,     // your email
        pass: process.env.SMTP_PASSWORD, // Gmail App Password
      },
    });

    const mailOptions = {
      from: `"Fyndo Demo" <your-email@gmail.com>`,
      to: "raja.t@fyndo.ai",
      subject: "New Demo Request Submitted",   
      html: `
        <h2>New Demo Form Submission</h2>
        <p><strong>Name:</strong> ${firstName} ${lastName}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Company:</strong> ${company}</p>
        <p><strong>Organization Size:</strong> ${organizationSize}</p>
        <p><strong>Country:</strong> ${country}</p>
        <p><strong>Challenges:</strong> ${challenges}</p>
      `,
    };   

    await transporter.sendMail(mailOptions);

    return res.status(201).json({
      message: "Submitted successfully & email sent!",
      data: demoData,
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({ message: "Internal Server Error", error });
  }
};
 