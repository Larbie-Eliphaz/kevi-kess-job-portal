const express = require('express');
const { getCollection, newId } = require('../db');
const { sendApplicantRequestEmail } = require('../mailer');

const router = express.Router();
const APPLICANT_POSITIONS = ['Housekeeper', 'Cook', 'Security / Bodyguard', 'Driver', 'Waiter / Waitress', 'Other'];

const str = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const PHONE_RE = /^[+()\d\s.-]{7,30}$/;

const metadata = (req) => ({
  ip: req.ip,
  userAgent: (req.get('user-agent') || '').slice(0, 300)
});

router.post('/candidates', async (req, res, next) => {
  try {
    const b = req.body || {};
    const doc = {
      name: str(b.name),
      phone: str(b.phone),
      email: str(b.email).toLowerCase(),
      primaryPosition: str(b.primaryPosition),
      yearsExperience: str(b.yearsExperience),
      workArrangement: str(b.workArrangement)
    };
    const errors = [];
    if (!doc.name) errors.push('Full name is required.');
    if (doc.name.length > 120) errors.push('Full name must be 120 characters or fewer.');
    if (!PHONE_RE.test(doc.phone)) errors.push('A valid phone number is required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(doc.email)) errors.push('A valid email address is required.');
    if (!APPLICANT_POSITIONS.includes(doc.primaryPosition)) errors.push('Please choose a valid position.');
    if (doc.yearsExperience && (!Number.isFinite(Number(doc.yearsExperience)) || Number(doc.yearsExperience) < 0)) {
      errors.push('Years of experience must be a positive number.');
    }
    if (doc.workArrangement && !['Live-in', 'Live-out', 'Either'].includes(doc.workArrangement)) {
      errors.push('Please choose a valid work arrangement.');
    }
    if (errors.length) return res.status(400).json({ success: false, errors });

    const now = new Date();
    const id = newId();
    const collection = await getCollection('Candidates');
    await collection.insertOne({
      _id: id,
      ...doc,
      ...metadata(req),
      status: 'new',
      notes: '',
      emailStatus: 'pending',
      createdAt: now,
      updatedAt: now
    });
    try {
      await sendApplicantRequestEmail(doc);
      await collection.updateOne(
        { _id: id },
        { $set: { emailStatus: 'sent', emailSentAt: new Date(), updatedAt: new Date() } }
      );
      res.status(201).json({ success: true, id });
    } catch (error) {
      await collection.updateOne(
        { _id: id },
        { $set: { emailStatus: 'failed', updatedAt: new Date() } }
      );
      next(error);
    }
  } catch (err) { next(err); }
});

router.post('/employers', async (req, res, next) => {
  try {
    const b = req.body || {};
    const countRaw = str(b.count);
    const doc = {
      company: str(b.company),
      phone: str(b.phone),
      role: str(b.role),
      count: countRaw ? Number(countRaw) : null,
      details: str(b.details)
    };
    const errors = [];
    if (!doc.company) errors.push('Company / contact name is required.');
    if (doc.company.length > 160) errors.push('Company / contact name must be 160 characters or fewer.');
    if (!PHONE_RE.test(doc.phone)) errors.push('A valid phone number is required.');
    if (!doc.role) errors.push('Worker type / job role is required.');
    if (doc.role.length > 200) errors.push('Worker type / job role must be 200 characters or fewer.');
    if (doc.details.length > 3000) errors.push('Requirements must be 3000 characters or fewer.');
    if (doc.count !== null && (!Number.isInteger(doc.count) || doc.count < 1 || doc.count > 100000)) {
      errors.push('Number of workers must be a whole number between 1 and 100000.');
    }
    if (errors.length) return res.status(400).json({ success: false, errors });

    const now = new Date();
    const id = newId();
    await (await getCollection('Employers')).insertOne({
      _id: id,
      ...doc,
      ...metadata(req),
      status: 'new',
      notes: '',
      createdAt: now,
      updatedAt: now
    });
    res.status(201).json({ success: true, id });
  } catch (err) { next(err); }
});

module.exports = router;
