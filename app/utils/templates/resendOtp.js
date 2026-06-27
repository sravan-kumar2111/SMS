exports.resendOtpTemplate = ({ name, otp, orgName }) => `
  <div style="font-family: Arial, sans-serif; line-height: 1.6;">
    <h2>Your New OTP</h2>

    <p>Hello <strong>${name}</strong>,</p>

    <p>
      As requested, here is your new OTP for <strong>${orgName}</strong>:
    </p>

    <h1 style="letter-spacing: 4px;">${otp}</h1>

    <p>This OTP will expire in <strong>5 minutes</strong>.</p>

    <br/>
    <p>Regards,<br/><strong>Fyndo Team</strong></p>
  </div>
`;
