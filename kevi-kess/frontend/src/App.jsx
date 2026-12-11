import { useEffect, useState } from 'react';
import APPLICANT_FIELDS from '@shared/applicantFields.json';

const SECTORS = [
  'Construction & Engineering', 'Healthcare & Support', 'Hospitality & Tourism',
  'Transportation & Logistics', 'Agriculture & Farming', 'Office & Administration',
  'Manufacturing & Production', 'Retail & Sales', 'Security', 'Other'
];
const JOB_TYPES = ['full-time', 'part-time', 'contract', 'temporary'];
const APPLICATION_STATUSES = ['under_review', 'shortlisted', 'interview', 'offer', 'rejected'];
const ENQUIRY_STATUSES = ['new', 'contacted', 'shortlisted', 'placed', 'rejected'];
const ADMIN_SECTIONS = ['candidates', 'applicants', 'employers', 'accounts', 'jobs', 'applications'];
const APPLICANT_POSITIONS = APPLICANT_FIELDS.find((field) => field.key === 'primaryPosition').options;

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (data.errors || []).join(' ') || data.error || `Request failed (${response.status}).`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

function Message({ children, error = false }) {
  return children ? <p className={`message ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>{children}</p> : null;
}

function Header({ portal = false }) {
  return (
    <header className="site-header">
      <a className="brand" href="/"><span className="brand-mark">KK</span><span className="brand-copy"><strong>KEVI KESS</strong><small>Resources Ltd.</small></span></a>
      <nav>
        {portal ? <a href="/">Back to website</a> : <><a href="#services">Services</a><a href="#sectors">Job sectors</a><a href="#contact">Contact</a><a className="button small" href="/portal">Find a job <span aria-hidden="true">→</span></a></>}
      </nav>
    </header>
  );
}

function PublicSite() {
  const [formMessage, setFormMessage] = useState({});
  async function submit(event, type) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormMessage((prev) => ({ ...prev, [type]: '' }));
    try {
      await api(`/api/${type}`, json('POST', Object.fromEntries(new FormData(form))));
      form.reset();
      setFormMessage((prev) => ({ ...prev, [type]: 'Thank you. Your details have been submitted.' }));
    } catch (error) {
      setFormMessage((prev) => ({ ...prev, [type]: error.message }));
    }
  }

  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><span></span> Recruitment · Training · Placement</p>
            <h1>Great people.<br /><em>Better opportunities.</em></h1>
            <p>We connect ambitious businesses with capable professionals, and help candidates build the careers they deserve.</p>
            <div className="actions"><a className="button gold" href="#candidate-form">Find a job <span aria-hidden="true">→</span></a><a className="button ghost" href="#employer-form">Hire workers</a></div>
            <div className="hero-proof"><div><strong>10+</strong><span>Industries served</span></div><div><strong>100%</strong><span>People focused</span></div><div><strong>1:1</strong><span>Personal support</span></div></div>
          </div>
          <div className="hero-media">
            <img src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1100&q=85" alt="A diverse team collaborating at work" />
            <div className="hero-image-label"><span className="label-icon">✓</span><div><strong>Trusted recruitment support</strong><small>From first conversation to placement</small></div></div>
            <div className="hero-accent">People first.<br />Always.</div>
          </div>
        </section>

        <section className="section" id="services">
          <div className="section-title"><p className="eyebrow">What we do</p><h2>Staffing solutions that move you forward</h2><p>Simple, personal support at every stage of the hiring journey.</p></div>
          <div className="three-cards">
            <article className="card image-card"><img src="https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=700&q=80" alt="Recruitment team meeting" /><div><span className="icon">01</span><h3>Recruitment</h3><p>We identify capable, qualified people who are ready to make an impact.</p><a href="#employer-form">Find talent →</a></div></article>
            <article className="card image-card"><img src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=700&q=80" alt="Candidates learning together" /><div><span className="icon">02</span><h3>Training</h3><p>We help candidates strengthen practical skills and prepare for work.</p><a href="#candidate-form">Start your journey →</a></div></article>
            <article className="card image-card"><img src="https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=700&q=80" alt="A professional workplace" /><div><span className="icon">03</span><h3>Placement</h3><p>We stay close throughout the journey to create lasting matches.</p><a href="/portal">Explore jobs →</a></div></article>
          </div>
        </section>

        <section className="section soft" id="sectors">
          <div className="sector-layout">
            <div className="sector-photo"><img src="https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=900&q=85" alt="Professional construction and engineering work" /><div><strong>Built around your goals</strong><span>Flexible recruitment across key industries</span></div></div>
            <div className="sector-content"><p className="eyebrow">Our expertise</p><h2>Talent for the sectors that keep Ghana moving</h2><p>From technical teams to frontline support, we understand the people and skills each industry needs.</p><div className="sector-list">{SECTORS.slice(0, -1).map((sector, index) => <span key={sector}><b>{String(index + 1).padStart(2, '0')}</b>{sector}</span>)}</div><a className="button" href="/portal">Browse open jobs <span aria-hidden="true">→</span></a></div>
          </div>
        </section>

        <section className="section" id="contact">
          <div className="section-title"><p className="eyebrow">Get started</p><h2>Let’s move your plans forward</h2><p>Tell us what you need and our team will be in touch.</p></div>
          <div className="form-grid">
            <form className="card form enquiry-card" id="candidate-form" onSubmit={(event) => submit(event, 'candidates')}>
              <div className="form-heading"><span>01</span><div><h3>Request to register</h3><p>Send a request to our team. We will respond before your office visit.</p></div></div>
              <label>Full name<input name="name" required maxLength="120" /></label>
              <label>Phone number<input name="phone" type="tel" required /></label>
              <label>Email address<input name="email" type="email" required maxLength="254" /></label>
              <label>Primary position<select name="primaryPosition" required defaultValue=""><option value="" disabled>Choose a position</option>{APPLICANT_POSITIONS.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Years of experience<input name="yearsExperience" type="number" min="0" step="1" /></label>
              <label>Work arrangement<select name="workArrangement" defaultValue=""><option value="">No preference</option><option>Live-in</option><option>Live-out</option><option>Either</option></select></label>
              <div className="request-checklist">
                <strong>What to prepare for your office visit</strong>
                <ul>
                  <li>Valid Ghana Card, passport, or voter ID</li>
                  <li>Passport photo and educational or training certificates</li>
                  <li>Medical report, police clearance, and guarantor letters</li>
                  <li>Proof of residence and employment letters, where available</li>
                </ul>
              </div>
              <button className="button" type="submit">Send registration request</button><Message>{formMessage.candidates}</Message>
            </form>
            <form className="card form" id="employer-form" onSubmit={(event) => submit(event, 'employers')}>
              <div className="form-heading"><span>02</span><div><h3>I need reliable workers</h3><p>Tell us the role and the team you’re building.</p></div></div>
              <label>Company / contact name<input name="company" required maxLength="120" /></label>
              <label>Phone number<input name="phone" type="tel" required /></label>
              <label>Worker type / job role<input name="role" required maxLength="120" /></label>
              <label>Number of workers<input name="count" type="number" min="1" step="1" /></label>
              <label>Requirements<textarea name="details" maxLength="2000" /></label>
              <button className="button" type="submit">Request workers</button><Message>{formMessage.employers}</Message>
            </form>
          </div>
        </section>
      </main>
      <footer className="footer"><div><strong>KEVI KESS RESOURCES LTD.</strong><span>Recruitment · Training · Placement</span></div><div><span>0273144451 / 0535799190</span><a href="/admin/login">Admin portal</a></div></footer>
    </>
  );
}

function AuthForm({ onAccount }) {
  const [mode, setMode] = useState('login');
  const role = 'employer';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const body = { email: form.get('email'), password: form.get('password') };
    if (mode === 'register') {
      body.role = role;
      body[role === 'candidate' ? 'fullName' : 'companyName'] = form.get('name');
      body.phone = form.get('phone');
    }
    try {
      const { account } = await api(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, json('POST', body));
      onAccount(account);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel auth-card">
      <div className="auth-visual">
        <span>Welcome</span>
        <strong>Your next opportunity starts here.</strong>
        <p>Sign in to apply, publish jobs, and keep every update in one place.</p>
      </div>
      <div className="auth-form-wrap">
      <h2>Your account</h2>
      <div className="tabs"><button className={mode === 'login' ? 'selected' : ''} onClick={() => { setMode('login'); setError(''); }}>Sign in</button><button className={mode === 'register' ? 'selected' : ''} onClick={() => { setMode('register'); setError(''); }}>Employer account</button></div>
      <form className="form compact" onSubmit={submit}>
        {mode === 'register' && <>
          <label>Company name<input name="name" required /></label>
          <label>Phone number<input name="phone" type="tel" required /></label>
        </>}
        <label>Email<input name="email" type="email" required maxLength="254" /></label>
        <label>Password<input name="password" type="password" required minLength={mode === 'register' ? 10 : 1} maxLength="128" /></label>
        <Message error>{error}</Message><button className="button" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create employer account' : 'Sign in'}</button>
      </form>
      </div>
    </section>
  );
}

function Portal() {
  const [account, setAccount] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [myJobs, setMyJobs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState({ q: '', location: '', sector: '', type: '' });
  const [search, setSearch] = useState('');

  async function loadJobs() {
    try {
      const params = new URLSearchParams({ limit: '50' });
      Object.entries(query).forEach(([key, value]) => { if (value) params.set(key, value); });
      const data = await api(`/api/jobs?${params}`);
      setJobs(data.items);
      setError('');
    } catch (err) { setError(err.message); }
  }
  async function loadWorkspace(current = account) {
    if (!current) return;
    try {
      await Promise.all([
        api('/api/notifications').then((data) => setNotifications(data.items)),
        current.role === 'candidate'
          ? api('/api/candidate/applications').then((data) => setApplications(data.items))
          : api('/api/employer/jobs').then((data) => setMyJobs(data.items))
      ]);
    } catch (err) { setError(err.message); }
  }
  useEffect(() => { loadJobs(); }, [search]);
  useEffect(() => {
    api('/api/auth/me').then(({ account: current }) => {
      setAccount(current);
      loadWorkspace(current);
    }).catch((err) => {
      if (err.status !== 401) setError(err.message);
    });
  }, []);

  async function signOut() {
    try {
      await api('/api/auth/logout', json('POST', {}));
      setAccount(null); setApplications([]); setMyJobs([]); setNotifications([]);
    } catch (err) { setError(err.message); }
  }
  async function submitProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const { account: updated } = await api('/api/auth/profile', json('PATCH', Object.fromEntries(new FormData(form))));
      setAccount(updated); setError('Profile saved.');
    } catch (err) { setError(err.message); }
  }
  async function apply(job) {
    const coverLetter = window.prompt('Cover letter (optional):') || '';
    try {
      await api(`/api/jobs/${job._id}/applications`, json('POST', { coverLetter }));
      setError('Application submitted.');
      loadWorkspace();
    } catch (err) { setError(err.message); }
  }
  async function createJob(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api('/api/employer/jobs', json('POST', Object.fromEntries(new FormData(form))));
      form.reset(); setError('Job published.'); loadWorkspace(); loadJobs();
    } catch (err) { setError(err.message); }
  }
  async function markRead(id) {
    try {
      await api(`/api/notifications/${id}/read`, json('PATCH', {}));
      loadWorkspace();
    } catch (err) { setError(err.message); }
  }

  return (
    <>
      <Header portal />
      <main className="portal-main">
        <section className="portal-intro"><div><p className="eyebrow">Jobs &amp; accounts</p><h1>{account?.role === 'employer' ? 'Your hiring workspace' : 'Find your next opportunity.'}</h1><p>Explore current openings, manage applications, and connect with qualified candidates.</p></div><div className="portal-intro-photo"><img src="https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=800&q=85" alt="Professionals collaborating" /></div></section>
        <Message error={Boolean(error && !error.includes('saved') && !error.includes('submitted') && !error.includes('published'))}>{error}</Message>
        <div className="portal-grid">
          <section className="panel jobs-panel">
            <h2>Open jobs</h2><p className="muted">Search current opportunities posted by employers.</p>
            <form className="filters" onSubmit={(event) => { event.preventDefault(); setSearch(String(Date.now())); }}>
              <input aria-label="Keyword" placeholder="Job title or keyword" value={query.q} onChange={(event) => setQuery({ ...query, q: event.target.value })} />
              <input aria-label="Location" placeholder="Location" value={query.location} onChange={(event) => setQuery({ ...query, location: event.target.value })} />
              <select aria-label="Sector" value={query.sector} onChange={(event) => setQuery({ ...query, sector: event.target.value })}><option value="">All sectors</option>{SECTORS.map((s) => <option key={s}>{s}</option>)}</select>
              <select aria-label="Employment type" value={query.type} onChange={(event) => setQuery({ ...query, type: event.target.value })}><option value="">Any type</option>{JOB_TYPES.map((type) => <option key={type} value={type}>{type.replace('-', ' ')}</option>)}</select>
              <button className="button">Search</button>
            </form>
            {jobs.length ? jobs.map((job) => <JobCard key={job._id} job={job} account={account} onApply={apply} />) : <p className="empty">No jobs match your search yet.</p>}
          </section>
          <aside className="workspace">
            {!account ? <AuthForm onAccount={(current) => { setAccount(current); loadWorkspace(current); }} /> : account.mustChangePassword ? <>
              <PasswordForm
                requiredChange
                onError={setError}
                onChanged={() => {
                  setAccount((current) => ({ ...current, mustChangePassword: false }));
                  setError('Password changed. Your account is now secured.');
                  loadWorkspace(account);
                }}
              />
            </> : <>
              <section className="panel">
                <h2>{account.role === 'employer' ? account.companyName || 'Employer account' : account.fullName || 'Candidate account'}</h2>
                <p className="muted">{account.email} · {account.role}</p>
                <button className="button secondary" onClick={signOut}>Sign out</button>
              </section>
              <ProfileForm account={account} onSubmit={submitProfile} />
              <PasswordForm onError={setError} />
              {account.role === 'candidate' ? <section className="panel"><h2>My applications</h2>{applications.map((item) => <article className="list-item" key={item._id}><strong>{item.job?.title || 'Job no longer available'}</strong><span className="badge">{item.status.replace('_', ' ')}</span>{!['withdrawn', 'rejected'].includes(item.status) && <button className="text-button" onClick={async () => { try { await api(`/api/candidate/applications/${item._id}`, json('PATCH', {})); loadWorkspace(); } catch (err) { setError(err.message); } }}>Withdraw</button>}</article>)}{!applications.length && <p className="muted">Your submitted applications will appear here.</p>}</section> :
                <EmployerWorkspace jobs={myJobs} onCreate={createJob} onChange={async (id, status) => { try { await api(`/api/employer/jobs/${id}`, json('PATCH', { status })); loadWorkspace(); } catch (err) { setError(err.message); } }} onError={setError} />}
              <section className="panel"><h2>Updates</h2>{notifications.map((item) => <div className="list-item" key={item._id}><span>{item.message}</span>{!item.readAt && <button className="text-button" onClick={() => markRead(item._id)}>Mark read</button>}</div>)}{!notifications.length && <p className="muted">Application and hiring updates will appear here.</p>}</section>
            </>}
          </aside>
        </div>
      </main>
      <footer className="footer"><a href="/">Kevi Kess Resources Ltd.</a><span>Recruitment, training and placement</span></footer>
    </>
  );
}

function JobCard({ job, account, onApply }) {
  const [details, setDetails] = useState(null);
  const [detailError, setDetailError] = useState('');
  async function toggleDetails() {
    if (details) { setDetails(null); return; }
    try { setDetails((await api(`/api/jobs/${job._id}`)).job); } catch (err) { setDetailError(err.message); }
  }
  return <article className="job-card"><h3>{job.title}</h3><p className="muted">{job.employer?.companyName || 'Kevi Kess employer'} · {job.location} · {job.sector}</p><p>{job.employmentType?.replace('-', ' ')} {job.salary && `· ${job.salary}`}</p><div className="actions"><button className="button secondary" onClick={toggleDetails}>{details ? 'Hide details' : 'View details'}</button>{account?.role === 'candidate' && <button className="button" onClick={() => onApply(job)}>Apply</button>}</div>{detailError && <Message error>{detailError}</Message>}{details && <div className="job-details"><p>{details.description}</p>{details.requirements && <p><strong>Requirements:</strong> {details.requirements}</p>}{details.employer?.companyDescription && <p>{details.employer.companyDescription}</p>}</div>}</article>;
}

function ProfileForm({ account, onSubmit }) {
  const candidate = account.role === 'candidate';
  const fields = candidate
    ? [['fullName', 'Full name'], ['phone', 'Phone'], ['location', 'Location'], ['skills', 'Skills'], ['experience', 'Experience']]
    : [['companyName', 'Company name'], ['phone', 'Phone'], ['location', 'Location'], ['companyDescription', 'Company description'], ['companyWebsite', 'Company website']];
  return <details className="panel"><summary>Edit profile</summary><form className="form compact" onSubmit={onSubmit}>{fields.map(([name, label]) => <label key={name}>{label}{['skills', 'experience', 'companyDescription'].includes(name) ? <textarea name={name} defaultValue={account[name] || ''} /> : <input name={name} type={name === 'companyWebsite' ? 'url' : 'text'} defaultValue={account[name] || ''} />}</label>)}<button className="button">Save profile</button></form></details>;
}

function PasswordForm({ onError, onChanged, requiredChange = false }) {
  const [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setMessage('');
    try {
      await api('/api/auth/password', json('PATCH', Object.fromEntries(new FormData(form))));
      form.reset();
      setMessage(requiredChange ? 'Password changed. Your account is now secured.' : 'Password updated. Other active sessions have been signed out.');
      if (onChanged) onChanged();
    } catch (err) { onError(err.message); }
  }
  const content = <form className="form compact" onSubmit={submit}>
    {requiredChange && <div className="password-required"><strong>Change your temporary password</strong><p>For security, create a new password before accessing your account.</p></div>}
    <label>Current / temporary password<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
    <label>New password<input name="newPassword" type="password" autoComplete="new-password" minLength="10" maxLength="128" required /></label>
    <p className="password-help">Use 10 or more characters with uppercase, lowercase, and a number.</p>
    {message && <Message>{message}</Message>}<button className="button">{requiredChange ? 'Secure my account' : 'Update password'}</button>
  </form>;
  return requiredChange ? <section className="panel password-change">{content}</section> : <details className="panel"><summary>Change password</summary>{content}</details>;
}

function EmployerWorkspace({ jobs, onCreate, onChange, onError }) {
  const [selected, setSelected] = useState('');
  const [applicants, setApplicants] = useState([]);
  async function viewApplicants(jobId) {
    if (selected === jobId) { setSelected(''); return; }
    try {
      const { items } = await api(`/api/employer/jobs/${jobId}/applications`);
      setApplicants(items); setSelected(jobId);
    } catch (err) { onError(err.message); }
  }
  return <>
    <section className="panel"><h2>Post a job</h2><form className="form compact" onSubmit={onCreate}>
      <label>Job title<input name="title" required maxLength="160" /></label><label>Sector<select name="sector" required defaultValue=""><option value="" disabled>Select a sector</option>{SECTORS.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label>Location<input name="location" required maxLength="160" /></label><label>Employment type<select name="employmentType">{JOB_TYPES.map((type) => <option key={type} value={type}>{type.replace('-', ' ')}</option>)}</select></label>
      <label>Salary<input name="salary" maxLength="120" /></label><label>Description<textarea name="description" required maxLength="5000" /></label><label>Requirements<textarea name="requirements" maxLength="3000" /></label><button className="button">Publish job</button>
    </form></section>
    <section className="panel"><h2>Your job posts</h2>{jobs.map((job) => <article className="list-item stacked" key={job._id}><strong>{job.title}</strong><span className="muted">{job.location} · {job.applicationCount} application(s) · {job.status}</span><div className="actions"><button className="button secondary" onClick={() => onChange(job._id, job.status === 'open' ? 'closed' : 'open')}>{job.status === 'open' ? 'Close job' : 'Reopen job'}</button><button className="button secondary" onClick={() => viewApplicants(job._id)}>Applicants</button></div>{selected === job._id && applicants.map((item) => <Applicant key={item._id} item={item} onError={onError} />)}</article>)}{!jobs.length && <p className="muted">You have not posted any jobs yet.</p>}</section>
  </>;
}

function Applicant({ item, onError }) {
  const [status, setStatus] = useState(item.status);
  async function update(event) {
    const next = event.target.value;
    try { await api(`/api/employer/applications/${item._id}`, json('PATCH', { status: next })); setStatus(next); }
    catch (err) { onError(err.message); }
  }
  return <div className="applicant"><strong>{item.candidate?.fullName}</strong><p>{item.candidate?.email} · {item.candidate?.phone}</p>{item.coverLetter && <p>{item.coverLetter}</p>}<select value={status} onChange={update}>{APPLICATION_STATUSES.map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}</select></div>;
}

function ApplicantCaptureForm({ request, onCreated, onClose }) {
  const requestName = request?.name?.trim().split(/\s+/).filter(Boolean) || [];
  const requestDefaults = {
    surname: requestName.length > 1 ? requestName.at(-1) : '',
    firstName: requestName.length > 1 ? requestName.slice(0, -1).join(' ') : requestName[0] || '',
    primaryPosition: request?.primaryPosition || '',
    yearsExperience: request?.yearsExperience || '',
    workArrangement: request?.workArrangement || '',
    phoneNumber: request?.phone || '',
    emailAddress: request?.email || ''
  };
  const [fullName, setFullName] = useState(request?.name || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [credentials, setCredentials] = useState(null);
  const groups = [...new Set(APPLICANT_FIELDS.map((field) => field.group))];

  function updateFullName(form) {
    const data = new FormData(form);
    setFullName([data.get('surname'), data.get('firstName'), data.get('otherNames')]
      .filter(Boolean)
      .join(' '));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = Object.fromEntries(new FormData(event.currentTarget));
      if (request?._id) body.requestId = request._id;
      const result = await api('/api/admin/applicants', json('POST', body));
      setCredentials({
        email: result.accountEmail,
        temporaryPassword: result.temporaryPassword,
        delivery: result.delivery
      });
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function renderField(field) {
    const defaultValue = field.key === 'dateReceived'
      ? new Date().toISOString().slice(0, 10)
      : requestDefaults[field.key] || '';
    const common = {
      name: field.key,
      id: `applicant-${field.key}`,
      required: field.required
    };

    if (field.key === 'applicantId') {
      return <input {...common} defaultValue="Assigned automatically" readOnly />;
    }
    if (field.key === 'fullName') {
      return <input {...common} value={fullName} readOnly />;
    }
    if (field.type === 'select') {
      return <select {...common} defaultValue={defaultValue}><option value="">Choose…</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select>;
    }
    if (field.type === 'textarea') {
      return <textarea {...common} defaultValue={defaultValue} />;
    }
    return <input {...common} type={field.type} min={field.min} defaultValue={defaultValue} />;
  }

  return (
    <section className="panel applicant-capture">
      <div className="capture-header">
        <div><p className="eyebrow">Office capture</p><h2>New applicant record</h2><p>Complete the fields from the applicant database workbook.</p></div>
        <button type="button" className="button secondary" onClick={onClose}>Close</button>
      </div>
      {request && <p className="capture-request">Linked to request from <strong>{request.name}</strong>.</p>}
      {credentials && <div className="temporary-credentials">
        <strong>Applicant account created</strong>
        <p>Give these credentials to the applicant. They must change the temporary password on first login.</p>
        <div><span>Email</span><code>{credentials.email}</code></div>
        <div><span>Temporary password</span><code>{credentials.temporaryPassword}</code></div>
        <div className="delivery-status">
          <span className={credentials.delivery?.email?.status === 'sent' ? 'sent' : 'failed'}>
            Email: {credentials.delivery?.email?.status === 'sent' ? 'sent' : 'not sent'}
          </span>
          <span className={credentials.delivery?.sms?.status === 'sent' ? 'sent' : 'failed'}>
            SMS: {credentials.delivery?.sms?.status === 'sent' ? 'sent' : 'not sent'}
          </span>
        </div>
        {credentials.delivery?.email?.status !== 'sent' && <p>{credentials.delivery?.email?.error}</p>}
        {credentials.delivery?.sms?.status !== 'sent' && <p>{credentials.delivery?.sms?.error}</p>}
        <button type="button" className="button secondary" onClick={() => navigator.clipboard?.writeText(`${credentials.email}\n${credentials.temporaryPassword}`)}>Copy credentials</button>
      </div>}
      <form className="form" onSubmit={submit} onChange={(event) => updateFullName(event.currentTarget)}>
        {request?._id && <input type="hidden" name="requestId" value={request._id} />}
        {groups.map((group) => (
          <fieldset key={group}>
            <legend>{group}</legend>
            <div className="applicant-field-grid">
              {APPLICANT_FIELDS.filter((field) => field.group === group).map((field) => (
                <label key={field.key} className={field.type === 'textarea' ? 'wide' : ''}>
                  {field.label}
                  {renderField(field)}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <Message error>{error}</Message>
        <button className="button capture-submit" disabled={busy}>{busy ? 'Saving applicant…' : 'Save applicant record'}</button>
      </form>
    </section>
  );
}

const ADMIN_COLUMNS = {
  candidates: [['name', 'Name'], ['phone', 'Phone'], ['email', 'Email'], ['primaryPosition', 'Position'], ['yearsExperience', 'Experience'], ['workArrangement', 'Arrangement']],
  applicants: [['applicantId', 'Form No.'], ['fullName', 'Full name'], ['primaryPosition', 'Position'], ['phoneNumber', 'Phone'], ['emailAddress', 'Email']],
  employers: [['company', 'Company / contact'], ['phone', 'Phone'], ['role', 'Worker type'], ['count', 'Count'], ['details', 'Requirements']],
  accounts: [['role', 'Account type'], ['email', 'Email'], ['fullName', 'Candidate'], ['companyName', 'Company'], ['phone', 'Phone']],
  jobs: [['title', 'Job title'], ['employer.companyName', 'Employer'], ['location', 'Location'], ['sector', 'Sector'], ['employmentType', 'Type']],
  applications: [['job.title', 'Job'], ['candidate.fullName', 'Candidate'], ['candidate.email', 'Candidate email'], ['employer.companyName', 'Employer']]
};

function AdminLogin() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api('/api/admin/login', json('POST', Object.fromEntries(new FormData(event.currentTarget))));
      window.location.assign('/admin');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <main className="login-page"><div className="login-shell"><div className="login-photo"><img src="https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1000&q=85" alt="A team at work" /><div><span>KEVI KESS</span><strong>People, progress,<br />and possibility.</strong></div></div><form className="panel form" onSubmit={submit}><p className="eyebrow">Admin workspace</p><h1>Welcome back</h1><p className="login-copy">Sign in to manage enquiries, accounts, jobs, and applications.</p><label>Username<input name="username" required autoComplete="username" /></label><label>Password<input name="password" type="password" required autoComplete="current-password" /></label><Message error>{error}</Message><button className="button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to dashboard'}</button><a href="/">← Back to website</a></form></div></main>;
}

function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [kind, setKind] = useState('candidates');
  const [items, setItems] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState('');
  const [showCapture, setShowCapture] = useState(false);
  const [captureRequest, setCaptureRequest] = useState(null);

  async function loadStats() {
    try { setStats(await api('/api/admin/stats')); }
    catch (err) {
      if (err.status === 401) window.location.replace('/admin/login');
      else setError(err.message);
    }
  }
  async function load() {
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (search) params.set('q', search);
    if (filter) params.set(kind === 'accounts' ? 'role' : 'status', filter);
    try {
      const data = await api(`/api/admin/${kind}?${params}`);
      setItems(data.items);
      setPages(data.pages || 1);
      setStatuses(kind === 'accounts' ? ['candidate', 'employer'] : data.statuses || []);
      setError('');
    } catch (err) {
      if (err.status === 401) window.location.replace('/admin/login');
      else setError(err.message);
    }
  }
  useEffect(() => { loadStats(); }, []);
  useEffect(() => { load(); }, [kind, search, filter, page]);
  async function signOut() {
    try { await api('/api/admin/logout', json('POST', {})); window.location.assign('/admin/login'); }
    catch (err) { setError(err.message); }
  }
  async function update(id, body, method = 'PATCH') {
    try { await api(`/api/admin/${kind}/${id}`, json(method, body)); load(); loadStats(); }
    catch (err) { setError(err.message); }
  }
  function startCapture(request = null) {
    setCaptureRequest(request);
    setShowCapture(true);
    setKind('applicants');
    setFilter('');
    setPage(1);
  }
  const statLabels = stats ? [
    ['Candidate enquiries', stats.candidates], ['New candidate enquiries', stats.newCandidates],
    ['Registered applicants', stats.registeredApplicants],
    ['Employer requests', stats.employers], ['New employer requests', stats.newEmployers],
    ['Candidate accounts', stats.candidateAccounts], ['Employer accounts', stats.employerAccounts],
    ['All jobs', stats.jobs], ['Open jobs', stats.openJobs], ['Applications', stats.applications]
  ] : [];
  return <div className="admin-page"><header className="admin-header"><div className="admin-brand"><span>KK</span><div><strong>KEVI KESS</strong><small>Admin workspace</small></div></div><div><button className="button secondary" onClick={() => { loadStats(); load(); }}>Refresh</button><button className="button" onClick={signOut}>Sign out</button></div></header><main className="admin-main">
    <Message error>{error}</Message>
    <div className="stats">{statLabels.map(([label, value]) => <div className="stat" key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
    <div className="admin-toolbar"><div className="tabs">{ADMIN_SECTIONS.map((section) => <button key={section} className={kind === section ? 'selected' : ''} onClick={() => { setKind(section); setFilter(''); setPage(1); setShowCapture(false); }}>{section}</button>)}</div><input placeholder="Search…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />{kind === 'applicants' && <button className="button" onClick={() => startCapture()}>Capture applicant</button>}{kind !== 'applicants' && <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}><option value="">All {kind === 'accounts' ? 'account types' : 'statuses'}</option>{statuses.map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}</select>}</div>
    {showCapture && kind === 'applicants' && <ApplicantCaptureForm request={captureRequest} onClose={() => { setShowCapture(false); setCaptureRequest(null); }} onCreated={() => { load(); loadStats(); }} />}
    <div className="table-scroll"><table><thead><tr><th>Created</th>{ADMIN_COLUMNS[kind].map(([, label]) => <th key={label}>{label}</th>)}{kind !== 'accounts' && kind !== 'applicants' && <th>Status</th>}{['candidates', 'employers'].includes(kind) && <><th>Notes</th><th>Actions</th></>}</tr></thead>
      <tbody>{items.map((item) => <AdminRow key={item._id} item={item} kind={kind} update={update} onCapture={startCapture} />)}</tbody></table>
      {!items.length && <p className="empty">No records found.</p>}
    </div>
    <div className="pager"><button className="button secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="button secondary" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div>
  </main></div>;
}

function AdminRow({ item, kind, update, onCapture }) {
  const pathValue = (object, path) => path.split('.').reduce((value, part) => value?.[part], object);
  return <tr><td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}</td>{ADMIN_COLUMNS[kind].map(([key]) => <td key={key}>{String(pathValue(item, key) ?? '')}</td>)}
    {kind !== 'accounts' && kind !== 'applicants' && <td><select value={item.status} onChange={(event) => update(item._id, { status: event.target.value })}>{(kind === 'jobs' ? ['open', 'closed'] : kind === 'applications' ? APPLICATION_STATUSES : ENQUIRY_STATUSES).map((value) => <option key={value}>{value}</option>)}</select></td>}
    {['candidates', 'employers'].includes(kind) && <><td><textarea aria-label="Admin notes" defaultValue={item.notes || ''} onBlur={(event) => { if (event.target.value !== (item.notes || '')) update(item._id, { notes: event.target.value }); }} /></td><td><div className="row-actions">{kind === 'candidates' && <button className="button secondary" onClick={() => onCapture(item)}>Capture applicant</button>}<button className="danger-button" onClick={() => { if (window.confirm('Delete this enquiry?')) update(item._id, {}, 'DELETE'); }}>Delete</button></div></td></>}
  </tr>;
}

export default function App() {
  const path = window.location.pathname;
  if (path === '/admin/login') return <AdminLogin />;
  if (path === '/admin') return <AdminDashboard />;
  if (path === '/portal' || path === '/jobs') return <Portal />;
  return <PublicSite />;
}
