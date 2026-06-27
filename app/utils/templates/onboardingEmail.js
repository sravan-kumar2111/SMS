exports.onboardingEmailTemplate = ({ name }) => `
  <div style="font-family: Arial, sans-serif; line-height: 1.6;">
    <h2>Welcome to Fyndo 🎉</h2>

    <p>Dear <strong>${name}</strong>,</p>

    <p>
      We are pleased to inform you that your organization onboarding has been
      <strong>successfully completed</strong>.
    </p>

    <p>
      You can now access your workspace and start using Fyndo by clicking the
      link below:
    </p>

    <p style="margin: 20px 0;">
      <a
        href="https://app.fyndo.ai"
        style="
          background-color: #2563eb;
          color: #ffffff;
          padding: 12px 20px;
          text-decoration: none;
          border-radius: 5px;
          display: inline-block;
        "
      >
        Login to Fyndo
      </a>
    </p>

    <p>
      If you have any questions or need assistance, feel free to reach out to
      our support team.
    </p>

    <p>
      Best regards,<br />
      <strong>Fyndo Team</strong><br />
      <a href="https://fyndo.ai">https://fyndo.ai</a>
    </p>
  </div>
`;
