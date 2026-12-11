const nodemailer = require('nodemailer');

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function configurationError() {
  const error = new Error('Applicant email is not configured.');
  error.code = 'EMAIL_NOT_CONFIGURED';
  error.statusCode = 503;
  return error;
}

function getTransporter() {
  const host = process.env.SMTP_HOST;
  if (!host) throw configurationError();

  const auth = process.env.SMTP_USER && process.env.SMTP_PASS
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    : undefined;

  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth
  });
}

async function sendApplicantRequestEmail(request) {
  const organizationEmail = process.env.ORGANIZATION_EMAIL;
  if (!organizationEmail) throw configurationError();

  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || organizationEmail;
  const details = [
    ['Full name', request.name],
    ['Phone', request.phone],
    ['Email', request.email],
    ['Primary position', request.primaryPosition],
    ['Years of experience', request.yearsExperience || 'Not provided'],
    ['Work arrangement', request.workArrangement || 'Not provided']
  ];

  try {
    await transporter.sendMail({
      from,
      to: organizationEmail,
      replyTo: request.email,
      subject: `New applicant registration request — ${request.name}`,
      text: [
        'A jobseeker has requested registration with Kevi Kess Resources.',
        '',
        ...details.map(([label, value]) => `${label}: ${value}`),
        '',
        'Please respond to the applicant and arrange an office visit.'
      ].join('\n'),
      html: `
        <h2>New applicant registration request</h2>
        <p>A jobseeker has requested registration with Kevi Kess Resources.</p>
        <table cellpadding="6" cellspacing="0" border="1" style="border-collapse:collapse">
          ${details.map(([label, value]) => `<tr><td><strong>${escapeHtml(label)}</strong></td><td>${escapeHtml(value)}</td></tr>`).join('')}
        </table>
        <p>Please respond to the applicant and arrange an office visit.</p>
      `
    });
  } catch (error) {
    const sendError = new Error('The applicant request email could not be sent.');
    sendError.code = 'EMAIL_SEND_FAILED';
    sendError.statusCode = 502;
    sendError.cause = error;
    throw sendError;
  }
}

async function sendApplicantCredentialsEmail(credentials) {
  const organizationEmail = process.env.ORGANIZATION_EMAIL;
  if (!organizationEmail) throw configurationError();

  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || organizationEmail;

  try {
    await transporter.sendMail({
      from,
      to: credentials.email,
      subject: 'Your Kevi Kess applicant account credentials',
      text: [
        `Dear ${credentials.fullName},`,
        '',
        'Your applicant account has been created by Kevi Kess Resources.',
        `Login email: ${credentials.email}`,
        `Temporary password: ${credentials.temporaryPassword}`,
        '',
        'Please sign in and change your temporary password immediately.',
        'For security, this temporary password expires after 7 days.'
      ].join('\n'),
      html: `
        <h2>Your applicant account is ready</h2>
        <p>Dear ${escapeHtml(credentials.fullName)},</p>
        <p>Your applicant account has been created by Kevi Kess Resources.</p>
        <table cellpadding="6" cellspacing="0" border="1" style="border-collapse:collapse">
          <tr><td><strong>Login email</strong></td><td>${escapeHtml(credentials.email)}</td></tr>
          <tr><td><strong>Temporary password</strong></td><td>${escapeHtml(credentials.temporaryPassword)}</td></tr>
        </table>
        <p>Please sign in and change your temporary password immediately.</p>
        <p><small>For security, this temporary password expires after 7 days.</small></p>
      `
    });
  } catch (error) {
    const sendError = new Error('The applicant credentials email could not be sent.');
    sendError.code = 'EMAIL_SEND_FAILED';
    sendError.statusCode = 502;
    sendError.cause = error;
    throw sendError;
  }
}

module.exports = { sendApplicantRequestEmail, sendApplicantCredentialsEmail };
