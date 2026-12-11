const APPLICANT_FIELDS = require('../shared/applicantFields.json');
const FIELD_MAP = new Map(APPLICANT_FIELDS.map((field) => [field.key, field]));

function normalizeApplicantInput(body) {
  const input = {};
  const errors = [];

  for (const field of APPLICANT_FIELDS) {
    if (field.readonly || !(field.key in body)) continue;
    let value = body[field.key];
    if (value === undefined || value === null || value === '') {
      input[field.key] = '';
      continue;
    }

    if (field.type === 'number') {
      value = Number(value);
      if (!Number.isFinite(value) || (field.min !== undefined && value < field.min)) {
        errors.push(`${field.label} must be a valid number.`);
      } else {
        input[field.key] = value;
      }
    } else if (field.type === 'date') {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        errors.push(`${field.label} must be a valid date.`);
      } else {
        input[field.key] = date;
      }
    } else if (field.type === 'select') {
      value = String(value).trim();
      if (!field.options.includes(value)) {
        errors.push(`Choose a valid value for ${field.label}.`);
      } else {
        input[field.key] = value;
      }
    } else {
      input[field.key] = String(value).trim();
    }
  }

  for (const field of APPLICANT_FIELDS) {
    if (field.required && !input[field.key]) {
      errors.push(`${field.label} is required.`);
    }
  }

  return { input, errors };
}

module.exports = { APPLICANT_FIELDS, FIELD_MAP, normalizeApplicantInput };
