exports.inviteUserTemplate = ({ invitedBy, orgName, inviteLink }) => `
  <div style="font-family: Arial, sans-serif; line-height: 1.6;">
    <h2>You’re Invited to ${orgName} 🎉</h2>

    <p>
      <strong>${invitedBy}</strong> has invited you to join
      <strong>${orgName}</strong> on Fyndo.
    </p>

    <p>
      Click the button below to accept the invitation and get started:
    </p>

    <p style="margin: 20px 0;">
      <a
        href="${inviteLink}"
        style="
          background-color: #2563eb;
          color: #ffffff;
          padding: 12px 20px;
          text-decoration: none;
          border-radius: 5px;
          display: inline-block;
        "
      >
        Accept Invitation
      </a>
    </p>

    <p>
      If you were not expecting this invitation, you can safely ignore this email.
    </p>

    <br/>
    <p>
      Regards,<br/>
      <strong>Fyndo Team</strong>
    </p>
  </div>
`;
