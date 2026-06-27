exports.loginOtpTemplate = ({ name, otp, orgName }) => `
  <div style="font-family: Arial, sans-serif; line-height: 1.6;">
    <h2>Login OTP</h2>

    <p>Hello <strong>${name}</strong>,</p>

    <p>
      Your OTP for logging into <strong>${orgName}</strong> is:
    </p>

    <h1 style="letter-spacing: 4px;">${otp}</h1>

    <p>This OTP is valid for <strong>5 minutes</strong>.</p>

    <p>If you didn’t request this, please ignore this email.</p>

    <br/>
    <p>Regards,<br/><strong>VidyaTrack Team</strong></p>
  </div>
`;
