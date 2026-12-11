const express = require('express');
const crypto = require('crypto');
const { getCollection, isValidId, newId } = require('../db');
const { normalizeApplicantInput } = require('../applicantFields');
const { passwordHash } = require('../passwords');
const { sendApplicantCredentialsEmail } = require('../mailer');
const { sendApplicantCredentialsSms } = require('../sms');
const {
  APPLICATION_STATUSES,
  CANDIDATE_STATUSES,
  EMPLOYER_STATUSES,
  JOB_STATUSES
} = require('../constants');

const router = express.Router();
const ENQUIRIES = {
  candidates: {
    collection: 'Candidates',
    statuses: CANDIDATE_STATUSES,
    search: ['name', 'phone', 'email', 'primaryPosition', 'yearsExperience', 'workArrangement']
  },
  employers: {
    collection: 'Employers',
    statuses: EMPLOYER_STATUSES,
    search: ['company', 'phone', 'role', 'details']
  }
};

function pageOptions(req) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
  return { page, limit, offset: (page - 1) * limit };
}

function searchFilter(fields, value) {
  if (typeof value !== 'string' || !value.trim()) return {};
  const regex = new RegExp(value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  return { $or: fields.map((field) => ({ [field]: regex })) };
}

function enquiryResult(row) {
  const { ip, userAgent, ...item } = row;
  return { ...item, meta: { ip, userAgent } };
}

for (const [path, config] of Object.entries(ENQUIRIES)) {
  router.get(`/${path}`, async (req, res, next) => {
    try {
      const { page, limit, offset } = pageOptions(req);
      const filter = {};
      if (config.statuses.includes(req.query.status)) filter.status = req.query.status;
      Object.assign(filter, searchFilter(config.search, req.query.q));
      const collection = await getCollection(config.collection);
      const [items, total] = await Promise.all([
        collection.find(filter).sort({ createdAt: -1 }).skip(offset).limit(limit).toArray(),
        collection.countDocuments(filter)
      ]);
      res.json({
        items: items.map(enquiryResult),
        total,
        page,
        pages: Math.ceil(total / limit),
        statuses: config.statuses
      });
    } catch (err) { next(err); }
  });

  router.patch(`/${path}/:id`, async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!isValidId(id)) return res.status(400).json({ error: 'Invalid id.' });
      const update = {};
      if (typeof req.body.status === 'string' && config.statuses.includes(req.body.status)) {
        update.status = req.body.status;
      }
      if (typeof req.body.notes === 'string') update.notes = req.body.notes.slice(0, 2000);
      if (!Object.keys(update).length) return res.status(400).json({ error: 'Nothing to update.' });
      const updated = await (await getCollection(config.collection)).findOneAndUpdate(
        { _id: id },
        { $set: { ...update, updatedAt: new Date() } },
        { returnDocument: 'after' }
      );
      if (!updated) return res.status(404).json({ error: 'Not found.' });
      res.json(enquiryResult(updated));
    } catch (err) { next(err); }
  });

  router.delete(`/${path}/:id`, async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!isValidId(id)) return res.status(400).json({ error: 'Invalid id.' });
      const deleted = await (await getCollection(config.collection)).deleteOne({ _id: id });
      if (!deleted.deletedCount) return res.status(404).json({ error: 'Not found.' });
      res.json({ success: true });
    } catch (err) { next(err); }
  });
}

router.get('/accounts', async (req, res, next) => {
  try {
    const { page, limit, offset } = pageOptions(req);
    const filter = {};
    if (['candidate', 'employer'].includes(req.query.role)) filter.role = req.query.role;
    Object.assign(filter, searchFilter(['email', 'fullName', 'companyName', 'phone', 'location'], req.query.q));
    const collection = await getCollection('Accounts');
    const [items, total] = await Promise.all([
      collection.find(filter, {
        projection: { passwordHash: 0, skills: 0, experience: 0, companyDescription: 0, companyWebsite: 0 }
      }).sort({ createdAt: -1 }).skip(offset).limit(limit).toArray(),
      collection.countDocuments(filter)
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

router.get('/applicants', async (req, res, next) => {
  try {
    const { page, limit, offset } = pageOptions(req);
    const filter = {};
    Object.assign(filter, searchFilter(
      ['applicantId', 'fullName', 'phoneNumber', 'emailAddress', 'primaryPosition'],
      req.query.q
    ));
    const collection = await getCollection('Applicants');
    const [items, total] = await Promise.all([
      collection.find(filter).sort({ dateReceived: -1 }).skip(offset).limit(limit).toArray(),
      collection.countDocuments(filter)
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

router.post('/applicants', async (req, res, next) => {
  try {
    const { input, errors } = normalizeApplicantInput(req.body || {});
    if (errors.length) return res.status(400).json({ errors });

    const requestId = req.body && req.body.requestId;
    if (requestId && !isValidId(requestId)) {
      return res.status(400).json({ error: 'Invalid applicant request id.' });
    }
    if (requestId) {
      const request = await (await getCollection('Candidates')).findOne({ _id: requestId });
      if (!request) return res.status(404).json({ error: 'Applicant request not found.' });
    }

    const email = input.emailAddress.toLowerCase();
    const accounts = await getCollection('Accounts');
    if (await accounts.findOne({ email })) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const temporaryPassword = crypto.randomBytes(9).toString('base64url');
    const now = new Date();
    const fullName = [input.surname, input.firstName, input.otherNames]
      .filter(Boolean)
      .join(' ');
    const account = {
      _id: newId(),
      email,
      passwordHash: await passwordHash(temporaryPassword),
      role: 'candidate',
      fullName,
      phone: input.phoneNumber,
      location: input.residentialAddress || '',
      skills: input.languagesSpoken || '',
      experience: input.yearsExperience ? `${input.yearsExperience} years` : '',
      companyName: '',
      companyDescription: '',
      companyWebsite: '',
      mustChangePassword: true,
      temporaryPasswordExpiresAt: new Date(now.getTime() + 7 * 86400000),
      createdBy: 'organization',
      createdAt: now,
      updatedAt: now
    };
    await accounts.insertOne(account);

    try {
      const counter = await (await getCollection('ApplicantCounters')).findOneAndUpdate(
        { _id: 'applicantId' },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after' }
      );
      const applicantId = `KK-${String(counter.seq).padStart(4, '0')}`;
      const applicant = {
        _id: newId(),
        applicantId,
        fullName,
        ...input,
        accountId: account._id,
        ...(requestId ? { requestId } : {}),
        createdAt: now,
        updatedAt: now
      };
      await (await getCollection('Applicants')).insertOne(applicant);
      await accounts.updateOne(
        { _id: account._id },
        { $set: { applicantId: applicant._id, updatedAt: now } }
      );
      if (requestId) {
        await (await getCollection('Candidates')).updateOne(
          { _id: requestId },
          { $set: { status: 'contacted', updatedAt: now } }
        );
      }
      const credentials = {
        fullName,
        email,
        phone: input.phoneNumber,
        temporaryPassword
      };
      const [emailDelivery, smsDelivery] = await Promise.allSettled([
        sendApplicantCredentialsEmail(credentials),
        sendApplicantCredentialsSms(credentials)
      ]);
      const delivery = {
        email: emailDelivery.status === 'fulfilled'
          ? { status: 'sent' }
          : { status: 'failed', error: emailDelivery.reason.message },
        sms: smsDelivery.status === 'fulfilled'
          ? { status: 'sent' }
          : { status: 'failed', error: smsDelivery.reason.message }
      };
      const deliveryAt = new Date();
      await accounts.updateOne(
        { _id: account._id },
        {
          $set: {
            credentialDelivery: delivery,
            credentialDeliveryAt: deliveryAt,
            updatedAt: deliveryAt
          }
        }
      );
      await (await getCollection('Applicants')).updateOne(
        { _id: applicant._id },
        {
          $set: {
            credentialDelivery: delivery,
            credentialDeliveryAt: deliveryAt,
            updatedAt: deliveryAt
          }
        }
      );
      res.status(201).json({
        applicant,
        accountEmail: email,
        temporaryPassword,
        delivery
      });
    } catch (error) {
      await accounts.deleteOne({ _id: account._id });
      throw error;
    }
  } catch (err) { next(err); }
});

router.get('/jobs', async (req, res, next) => {
  try {
    const { page, limit, offset } = pageOptions(req);
    const filter = {};
    if (JOB_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    Object.assign(filter, searchFilter(['title', 'sector', 'location', 'description'], req.query.q));
    const collection = await getCollection('Jobs');
    const [jobs, total] = await Promise.all([
      collection.find(filter).sort({ createdAt: -1 }).skip(offset).limit(limit).toArray(),
      collection.countDocuments(filter)
    ]);
    const employers = await (await getCollection('Accounts'))
      .find({ _id: { $in: jobs.map((job) => job.employer) } }).toArray();
    const employerMap = new Map(employers.map((employer) => [employer._id, employer]));
    const items = jobs.map(({ employer: employerId, ...job }) => ({
      ...job,
      employer: {
        _id: employerId,
        companyName: employerMap.get(employerId)?.companyName,
        email: employerMap.get(employerId)?.email
      }
    }));
    res.json({ items, total, page, pages: Math.ceil(total / limit), statuses: JOB_STATUSES });
  } catch (err) { next(err); }
});

router.patch('/jobs/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = req.body && req.body.status;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid id.' });
    if (!JOB_STATUSES.includes(status)) return res.status(400).json({ error: 'Choose open or closed status.' });
    const updated = await (await getCollection('Jobs')).findOneAndUpdate(
      { _id: id },
      { $set: { status, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(404).json({ error: 'Not found.' });
    res.json(updated);
  } catch (err) { next(err); }
});

router.get('/applications', async (req, res, next) => {
  try {
    const { page, limit, offset } = pageOptions(req);
    const filter = {};
    if (APPLICATION_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    const collection = await getCollection('Applications');
    const [applications, total] = await Promise.all([
      collection.find(filter).sort({ createdAt: -1 }).skip(offset).limit(limit).toArray(),
      collection.countDocuments(filter)
    ]);
    const ids = [...new Set(applications.flatMap((application) => [application.job, application.candidate, application.employer]))];
    const [jobs, accounts] = await Promise.all([
      (await getCollection('Jobs')).find({ _id: { $in: ids } }).toArray(),
      (await getCollection('Accounts')).find({ _id: { $in: ids } }).toArray()
    ]);
    const jobMap = new Map(jobs.map((job) => [job._id, job]));
    const accountMap = new Map(accounts.map((account) => [account._id, account]));
    const items = applications.map(({ job: jobId, candidate: candidateId, employer: employerId, ...application }) => ({
      ...application,
      job: { _id: jobId, title: jobMap.get(jobId)?.title },
      candidate: {
        _id: candidateId,
        email: accountMap.get(candidateId)?.email,
        fullName: accountMap.get(candidateId)?.fullName
      },
      employer: {
        _id: employerId,
        email: accountMap.get(employerId)?.email,
        companyName: accountMap.get(employerId)?.companyName
      }
    }));
    res.json({ items, total, page, pages: Math.ceil(total / limit), statuses: APPLICATION_STATUSES });
  } catch (err) { next(err); }
});

router.patch('/applications/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = req.body && req.body.status;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid id.' });
    if (!APPLICATION_STATUSES.includes(status)) return res.status(400).json({ error: 'Choose a valid application status.' });
    const updated = await (await getCollection('Applications')).findOneAndUpdate(
      { _id: id },
      { $set: { status, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(404).json({ error: 'Not found.' });
    res.json(updated);
  } catch (err) { next(err); }
});

router.get('/stats', async (req, res, next) => {
  try {
    const db = await getCollection('Candidates');
    const [candidates, newCandidates, employers, newEmployers, candidateAccounts,
      employerAccounts, jobs, openJobs, applications, registeredApplicants] = await Promise.all([
      db.countDocuments(),
      db.countDocuments({ status: 'new' }),
      (await getCollection('Employers')).countDocuments(),
      (await getCollection('Employers')).countDocuments({ status: 'new' }),
      (await getCollection('Accounts')).countDocuments({ role: 'candidate' }),
      (await getCollection('Accounts')).countDocuments({ role: 'employer' }),
      (await getCollection('Jobs')).countDocuments(),
      (await getCollection('Jobs')).countDocuments({ status: 'open' }),
      (await getCollection('Applications')).countDocuments(),
      (await getCollection('Applicants')).countDocuments()
    ]);
    res.json({
      candidates, newCandidates, employers, newEmployers,
      candidateAccounts, employerAccounts, jobs, openJobs, applications, registeredApplicants
    });
  } catch (err) { next(err); }
});

module.exports = router;
