const twilio = require('twilio');

function configurationError() {
  const error = new Error('SMS delivery is not configured.');
  error.code = 'SMS_NOT_CONFIGURED';
  error.statusCode = 503;
  return error;
}

function normalizePhoneNumber(value) {
  const digits = String(value || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  if (/^0\d{9}$/.test(digits)) return `+233${digits.slice(1)}`;
  return '';
}

async function sendApplicantCredentialsSms(credentials) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!accountSid || !authToken || !from) throw configurationError();

  const to = normalizePhoneNumber(credentials.phone);
  if (!to) {
    const error = new Error('The applicant phone number is not valid for SMS delivery.');
    error.code = 'SMS_INVALID_PHONE';
    error.statusCode = 400;
    throw error;
  }

  try {
    const client = twilio(accountSid, authToken);
    await client.messages.create({
      from,
      to,
      body: [
        'Kevi Kess Resources — your applicant account is ready.',
        `Login email: ${credentials.email}`,
        `Temporary password: ${credentials.temporaryPassword}`,
        'Please change your password on first login.'
      ].join('\n')
    });
  } catch (error) {
    const sendError = new Error('The applicant credentials SMS could not be sent.');
    sendError.code = 'SMS_SEND_FAILED';
    sendError.statusCode = 502;
    sendError.cause = error;
    throw sendError;
  }
}

module.exports = { normalizePhoneNumber, sendApplicantCredentialsSms };
