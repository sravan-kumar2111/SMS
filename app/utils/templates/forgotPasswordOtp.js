exports.forgotPasswordOtpTemplate = ({ name, otp }) => `
  <div style="font-family: Arial, sans-serif; line-height: 1.6;">
    <h2>Reset Your Password</h2>

    <p>Hello <strong>${name}</strong>,</p>

    <p>
      You requested to reset your password. Use the OTP below to proceed:
    </p>

    <h1 style="letter-spacing: 4px;">${otp}</h1>

    <p>This OTP is valid for <strong>5 minutes</strong>.</p>

    <p>If you didn't request this, please ignore this email.</p>

    <br/>
    <p>Regards,<br/><strong>VidyaTrack Team</strong></p>
  </div>
`;
