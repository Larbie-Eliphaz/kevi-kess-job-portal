const express = require('express');
const { getCollection, isValidId, newId } = require('../db');
const {
  APPLICATION_STATUSES,
  EMPLOYER_APPLICATION_STATUSES,
  JOB_STATUSES,
  JOB_TYPES,
  SECTORS
} = require('../constants');
const { clearCookie, createSession, getToken, hashToken, requireAuth, requireRole } = require('../middleware/accountAuth');
const { passwordHash, passwordMatches } = require('../passwords');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+()\d\s.-]{7,30}$/;
const str = (value) => typeof value === 'string' ? value.trim() : '';

function publicAccount(account) {
  const { passwordHash, ...data } = account;
  return data;
}

function pagination(req, defaultLimit, maxLimit) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, offset: (page - 1) * limit };
}

function searchFilter(fields, value) {
  const search = str(value);
  if (!search) return {};
  const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  return { $or: fields.map((field) => ({ [field]: regex })) };
}

function validateJob(body) {
  const job = {
    title: str(body.title),
    sector: str(body.sector),
    location: str(body.location),
    employmentType: str(body.employmentType),
    salary: str(body.salary),
    description: str(body.description),
    requirements: str(body.requirements)
  };
  const errors = [];
  if (!job.title) errors.push('Job title is required.');
  if (!SECTORS.includes(job.sector)) errors.push('Choose a valid job sector.');
  if (!job.location) errors.push('Job location is required.');
  if (!JOB_TYPES.includes(job.employmentType)) errors.push('Choose a valid employment type.');
  if (!job.description) errors.push('Job description is required.');
  if (job.title.length > 160 || job.location.length > 160 || job.salary.length > 120 ||
      job.description.length > 5000 || job.requirements.length > 3000) {
    errors.push('One or more job fields exceed the allowed length.');
  }
  return { job, errors };
}

async function notify(accountId, message) {
  const now = new Date();
  await (await getCollection('Notifications')).insertOne({
    _id: newId(),
    account: accountId,
    message: message.slice(0, 240),
    href: '/portal#applications',
    readAt: null,
    createdAt: now,
    updatedAt: now
  });
}

async function jobForResponse(job, employer) {
  const { employer: employerId, ...data } = job;
  return {
    ...data,
    employer: {
      _id: employerId,
      companyName: employer.companyName,
      location: employer.location,
      ...(employer.companyDescription !== undefined ? { companyDescription: employer.companyDescription } : {}),
      ...(employer.companyWebsite !== undefined ? { companyWebsite: employer.companyWebsite } : {})
    }
  };
}

router.post('/auth/register', async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = str(body.email).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const role = str(body.role);
    if (role === 'candidate') {
      return res.status(403).json({ error: 'Candidate accounts must be created by the organization.' });
    }
    const errors = [];
    if (!EMAIL_RE.test(email) || email.length > 254) errors.push('Enter a valid email address.');
    if (password.length < 10 || password.length > 128) errors.push('Password must be between 10 and 128 characters.');
    if (!['candidate', 'employer'].includes(role)) errors.push('Choose candidate or employer account type.');

    const profile = { fullName: '', phone: '', companyName: '' };
    if (role === 'candidate') {
      profile.fullName = str(body.fullName);
      profile.phone = str(body.phone);
      if (!profile.fullName) errors.push('Full name is required.');
      if (profile.fullName.length > 120) errors.push('Full name must be 120 characters or fewer.');
      if (!PHONE_RE.test(profile.phone)) errors.push('Enter a valid phone number.');
    } else if (role === 'employer') {
      profile.companyName = str(body.companyName);
      profile.phone = str(body.phone);
      if (!profile.companyName) errors.push('Company name is required.');
      if (profile.companyName.length > 160) errors.push('Company name must be 160 characters or fewer.');
      if (!PHONE_RE.test(profile.phone)) errors.push('Enter a valid phone number.');
    }
    if (errors.length) return res.status(400).json({ errors });

    const now = new Date();
    const account = {
      _id: newId(),
      email,
      passwordHash: await passwordHash(password),
      role,
      ...profile,
      location: '',
      skills: '',
      experience: '',
      companyDescription: '',
      companyWebsite: '',
      createdAt: now,
      updatedAt: now
    };
    await (await getCollection('Accounts')).insertOne(account);
    const responseAccount = publicAccount(account);
    await createSession(responseAccount, res);
    res.status(201).json({ account: responseAccount });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'An account with that email already exists.' });
    next(err);
  }
});

router.post('/auth/login', async (req, res, next) => {
  try {
    const email = str(req.body && req.body.email).toLowerCase();
    const password = req.body && typeof req.body.password === 'string' ? req.body.password : '';
    const account = await (await getCollection('Accounts')).findOne({ email });
    if (!account || !(await passwordMatches(password, account.passwordHash))) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }
    if (account.mustChangePassword &&
        account.temporaryPasswordExpiresAt &&
        account.temporaryPasswordExpiresAt <= new Date()) {
      return res.status(401).json({ error: 'Your temporary password has expired. Contact the organization.' });
    }
    await createSession(account, res);
    res.json({ account: publicAccount(account) });
  } catch (err) {
    next(err);
  }
});

router.post('/auth/logout', async (req, res, next) => {
  try {
    const token = getToken(req);
    if (token) await (await getCollection('Sessions')).deleteOne({ tokenHash: hashToken(token) });
    clearCookie(res);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.get('/auth/me', requireAuth, (req, res) => res.json({ account: req.account }));

router.patch('/auth/profile', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const account = req.account;
    const update = {};
    const errors = [];
    if (account.role === 'candidate') {
      for (const field of ['fullName', 'phone', 'location', 'skills', 'experience']) {
        if (body[field] !== undefined) update[field] = str(body[field]);
      }
      if (update.fullName !== undefined && !update.fullName) errors.push('Full name is required.');
      if (update.phone !== undefined && !PHONE_RE.test(update.phone)) errors.push('Enter a valid phone number.');
    } else {
      for (const field of ['companyName', 'phone', 'location', 'companyDescription', 'companyWebsite']) {
        if (body[field] !== undefined) update[field] = str(body[field]);
      }
      if (update.companyWebsite) {
        try {
          const url = new URL(update.companyWebsite);
          if (!['http:', 'https:'].includes(url.protocol)) errors.push('Website must use http or https.');
        } catch {
          errors.push('Enter a valid website URL.');
        }
      }
      if (update.companyName !== undefined && !update.companyName) errors.push('Company name is required.');
      if (update.phone !== undefined && !PHONE_RE.test(update.phone)) errors.push('Enter a valid phone number.');
    }
    const maxLengths = {
      fullName: 120, phone: 30, location: 160, skills: 2000, experience: 3000,
      companyName: 160, companyDescription: 3000, companyWebsite: 300
    };
    for (const [field, value] of Object.entries(update)) {
      if (value.length > maxLengths[field]) errors.push(`${field} must be ${maxLengths[field]} characters or fewer.`);
    }
    if (errors.length) return res.status(400).json({ errors });
    if (!Object.keys(update).length) return res.status(400).json({ error: 'No profile fields to update.' });
    await (await getCollection('Accounts')).updateOne(
      { _id: account._id },
      { $set: { ...update, updatedAt: new Date() } }
    );
    const updated = await (await getCollection('Accounts')).findOne({ _id: account._id });
    res.json({ account: publicAccount(updated) });
  } catch (err) {
    next(err);
  }
});

router.patch('/auth/password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 10 || newPassword.length > 128) {
      return res.status(400).json({ error: 'New password must be between 10 and 128 characters.' });
    }
    if (!/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return res.status(400).json({ error: 'New password must contain an uppercase letter, lowercase letter, and number.' });
    }
    const account = await (await getCollection('Accounts')).findOne({ _id: req.account._id });
    if (!account || !(await passwordMatches(currentPassword, account.passwordHash))) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    if (await passwordMatches(newPassword, account.passwordHash)) {
      return res.status(400).json({ error: 'Choose a new password that differs from your temporary password.' });
    }
    await (await getCollection('Accounts')).updateOne(
      { _id: req.account._id },
      {
        $set: {
          passwordHash: await passwordHash(newPassword),
          mustChangePassword: false,
          updatedAt: new Date()
        },
        $unset: { temporaryPasswordExpiresAt: '' }
      }
    );
    await (await getCollection('Sessions')).deleteMany({
      account: req.account._id,
      _id: { $ne: req.sessionId }
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.get('/jobs', async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req, 12, 50);
    const filter = { status: 'open' };
    if (SECTORS.includes(req.query.sector)) filter.sector = req.query.sector;
    if (JOB_TYPES.includes(req.query.type)) filter.employmentType = req.query.type;
    Object.assign(filter, searchFilter(['title', 'description', 'requirements', 'sector'], req.query.q));
    const location = str(req.query.location);
    if (location) filter.location = new RegExp(location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const jobsCollection = await getCollection('Jobs');
    const [jobs, total] = await Promise.all([
      jobsCollection.find(filter).sort({ createdAt: -1 }).skip(offset).limit(limit).toArray(),
      jobsCollection.countDocuments(filter)
    ]);
    const accounts = await getCollection('Accounts');
    const employers = await accounts.find({ _id: { $in: jobs.map((job) => job.employer) } }).toArray();
    const employerMap = new Map(employers.map((employer) => [employer._id, employer]));
    const items = jobs.map((job) => jobForResponse(job, employerMap.get(job.employer) || {}));
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
});

router.get('/jobs/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid job id.' });
    const job = await (await getCollection('Jobs')).findOne({ _id: id, status: 'open' });
    if (!job) return res.status(404).json({ error: 'Job not found or no longer available.' });
    const employer = await (await getCollection('Accounts')).findOne({ _id: job.employer });
    res.json({ job: await jobForResponse(job, employer || {}) });
  } catch (err) {
    next(err);
  }
});

router.post('/jobs/:id/applications', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid job id.' });
    if (!req.account.fullName || !req.account.phone) {
      return res.status(400).json({ error: 'Complete your name and phone number in your profile before applying.' });
    }
    const job = await (await getCollection('Jobs')).findOne({ _id: id, status: 'open' });
    if (!job) return res.status(404).json({ error: 'Job not found or no longer available.' });
    const coverLetter = str(req.body && req.body.coverLetter);
    if (coverLetter.length > 3000) return res.status(400).json({ error: 'Cover letter must be 3000 characters or fewer.' });
    const now = new Date();
    const application = {
      _id: newId(),
      job: job._id,
      candidate: req.account._id,
      employer: job.employer,
      coverLetter,
      status: 'submitted',
      createdAt: now,
      updatedAt: now
    };
    await (await getCollection('Applications')).insertOne(application);
    await notify(job.employer, `${req.account.fullName} applied for ${job.title}.`);
    res.status(201).json({ application });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'You have already applied for this job.' });
    next(err);
  }
});

router.get('/candidate/applications', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const applications = await (await getCollection('Applications'))
      .find({ candidate: req.account._id }).sort({ createdAt: -1 }).toArray();
    const jobs = await (await getCollection('Jobs'))
      .find({ _id: { $in: applications.map((application) => application.job) } }).toArray();
    const jobMap = new Map(jobs.map((job) => [job._id, job]));
    const items = applications.map(({ job: jobId, ...application }) => ({
      ...application,
      job: jobMap.has(jobId) ? jobMap.get(jobId) : null
    }));
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.patch('/candidate/applications/:id', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid application id.' });
    const application = await (await getCollection('Applications')).findOneAndUpdate(
      { _id: id, candidate: req.account._id, status: { $nin: ['withdrawn', 'rejected'] } },
      { $set: { status: 'withdrawn', updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!application) return res.status(404).json({ error: 'Application not found or cannot be withdrawn.' });
    await notify(application.employer, `${req.account.fullName} withdrew an application.`);
    res.json({ application });
  } catch (err) {
    next(err);
  }
});

router.get('/employer/jobs', requireAuth, requireRole('employer'), async (req, res, next) => {
  try {
    const jobs = await (await getCollection('Jobs'))
      .find({ employer: req.account._id }).sort({ createdAt: -1 }).toArray();
    const applications = await getCollection('Applications');
    const items = await Promise.all(jobs.map(async (job) => ({
      ...job,
      applicationCount: await applications.countDocuments({ job: job._id, status: { $ne: 'withdrawn' } })
    })));
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/employer/jobs', requireAuth, requireRole('employer'), async (req, res, next) => {
  try {
    if (!req.account.companyName || !req.account.phone) {
      return res.status(400).json({ error: 'Complete your company name and phone number in your profile before posting a job.' });
    }
    const { job, errors } = validateJob(req.body || {});
    if (errors.length) return res.status(400).json({ errors });
    const now = new Date();
    const document = {
      _id: newId(),
      employer: req.account._id,
      ...job,
      status: 'open',
      createdAt: now,
      updatedAt: now
    };
    await (await getCollection('Jobs')).insertOne(document);
    res.status(201).json({ job: document });
  } catch (err) {
    next(err);
  }
});

router.patch('/employer/jobs/:id', requireAuth, requireRole('employer'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid job id.' });
    const current = await (await getCollection('Jobs')).findOne({ _id: id, employer: req.account._id });
    if (!current) return res.status(404).json({ error: 'Job not found.' });
    const body = req.body || {};
    const status = body.status === undefined ? current.status : body.status;
    if (!JOB_STATUSES.includes(status)) return res.status(400).json({ error: 'Choose open or closed status.' });
    const fields = ['title', 'sector', 'location', 'employmentType', 'salary', 'description', 'requirements'];
    const merged = { ...current, ...body };
    const { job, errors } = validateJob(merged);
    if (fields.some((field) => body[field] !== undefined) && errors.length) return res.status(400).json({ errors });
    const values = fields.some((field) => body[field] !== undefined) ? job : current;
    const update = { status, updatedAt: new Date() };
    for (const field of fields) update[field] = values[field];
    const updated = await (await getCollection('Jobs')).findOneAndUpdate(
      { _id: id, employer: req.account._id },
      { $set: update },
      { returnDocument: 'after' }
    );
    res.json({ job: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/employer/jobs/:id', requireAuth, requireRole('employer'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid job id.' });
    const job = await (await getCollection('Jobs')).findOne({ _id: id, employer: req.account._id });
    if (!job) return res.status(404).json({ error: 'Job not found.' });
    if (await (await getCollection('Applications')).findOne({ job: id })) {
      return res.status(409).json({ error: 'This job has applications. Close it instead to preserve its records.' });
    }
    await (await getCollection('Jobs')).deleteOne({ _id: id, employer: req.account._id });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.get('/employer/jobs/:jobId/applications', requireAuth, requireRole('employer'), async (req, res, next) => {
  try {
    const { jobId } = req.params;
    if (!isValidId(jobId)) return res.status(400).json({ error: 'Invalid job id.' });
    const job = await (await getCollection('Jobs')).findOne({ _id: jobId, employer: req.account._id });
    if (!job) return res.status(404).json({ error: 'Job not found.' });
    const applications = await (await getCollection('Applications'))
      .find({ job: jobId, status: { $ne: 'withdrawn' } }).sort({ createdAt: -1 }).toArray();
    const candidates = await (await getCollection('Accounts'))
      .find({ _id: { $in: applications.map((application) => application.candidate) } }).toArray();
    const candidateMap = new Map(candidates.map((candidate) => [candidate._id, candidate]));
    const items = applications.map(({ candidate: candidateId, ...application }) => {
      const candidate = candidateMap.get(candidateId);
      const { passwordHash, ...candidateData } = candidate || { _id: candidateId };
      return { ...application, candidate: candidateData };
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.patch('/employer/applications/:id', requireAuth, requireRole('employer'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid application id.' });
    const status = str(req.body && req.body.status);
    if (!EMPLOYER_APPLICATION_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Choose a valid applicant status.' });
    }
    const application = await (await getCollection('Applications')).findOneAndUpdate(
      { _id: id, employer: req.account._id, status: { $ne: 'withdrawn' } },
      { $set: { status, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!application) return res.status(404).json({ error: 'Application not found.' });
    const job = await (await getCollection('Jobs')).findOne({ _id: application.job });
    const jobTitle = job ? job.title : '';
    await notify(application.candidate, `Your application for ${jobTitle} is now ${status.replace('_', ' ')}.`);
    res.json({ application: { ...application, job: { title: jobTitle } } });
  } catch (err) {
    next(err);
  }
});

router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const items = await (await getCollection('Notifications'))
      .find({ account: req.account._id }).sort({ createdAt: -1 }).limit(50).toArray();
    res.json({ items, unread: items.filter((item) => !item.readAt).length });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid notification id.' });
    const item = await (await getCollection('Notifications')).findOneAndUpdate(
      { _id: id, account: req.account._id },
      { $set: { readAt: new Date(), updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!item) return res.status(404).json({ error: 'Notification not found.' });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
