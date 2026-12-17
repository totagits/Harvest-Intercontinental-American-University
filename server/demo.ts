import path from 'node:path';
import crypto from 'node:crypto';
import type { Operations } from './operations';

/**
 * HIAU DEMONSTRATION ONLY. Never initialize a demo against an institutional
 * database. Real university operations must not opt in to this mode.
 */
export const DEMO_HOST = 'hiau-demo.totag.network';
export const DEMO_ROLES = [
  { role: 'super_admin', label: 'University Administrator', email: 'demo.admin@hiau.invalid', name: 'Demo University Administrator' },
  { role: 'admissions_officer', label: 'Admissions Officer', email: 'demo.admissions@hiau.invalid', name: 'Demo Admissions Officer' },
  { role: 'registrar', label: 'Registrar', email: 'demo.registrar@hiau.invalid', name: 'Demo University Registrar' },
  { role: 'dean', label: 'Academic Dean', email: 'demo.dean@hiau.invalid', name: 'Demo Academic Dean' },
  { role: 'lecturer', label: 'Lecturer', email: 'demo.lecturer@hiau.invalid', name: 'Demo Faculty Lecturer' },
  { role: 'bursar', label: 'Bursar / Finance', email: 'demo.bursar@hiau.invalid', name: 'Demo Student Accounts Bursar' },
  { role: 'student', label: 'University Student', email: 'demo.student@hiau.invalid', name: 'Amina Example (Fictional)' },
] as const;

export const demoMode = () => process.env.HIAU_DEMO_MODE === 'isolated';

export function assertDemoDeployment() {
  if (!demoMode()) return;
  const expectedUrl = 'https://' + DEMO_HOST;
  const dataDir = process.env.DATA_DIR ?? '';
  const configuredUrl = process.env.APP_URL ?? '';
  const disallowedAdminBootstrap = process.env.INITIAL_ADMIN_EMAIL || process.env.INITIAL_ADMIN_TOKEN_HASH;
  if (process.env.NODE_ENV !== 'production' ||
      configuredUrl !== expectedUrl ||
      !path.isAbsolute(dataDir) ||
      !path.resolve(dataDir).toLowerCase().includes('demo') ||
      path.resolve(dataDir) === path.resolve(process.cwd(), 'data') ||
      disallowedAdminBootstrap) {
    throw new Error('Refusing HIAU demonstration startup: dedicated HTTPS host, isolated absolute demo DATA_DIR, production runtime and no institutional bootstrap are required.');
  }
  const externalCredentialPrefixes = [
    'SMTP_', 'TWILIO_', 'SOXARA_', 'TEXTBEE_', 'AWS_', 'DATABASE_URL', 'POSTGRES_', 'MAIL_', 'BILLING_', 'GOOGLE_', 'OPENAI_API_KEY',
    'S3_', 'PAYMENT_', 'MTN_MOMO_', 'ORANGE_MONEY_',
    'RESEND_', 'CALDAV_', 'GEMINI_', 'VAPID_', 'WEB_PUSH_',
    'LECTURE_CAPTURE_', 'OCCUPANCY_FEED_', 'BACKUP_ENCRYPTION_',
  ];
  for (const key of Object.keys(process.env)) {
    if (externalCredentialPrefixes.some(prefix => key.startsWith(prefix)) && process.env[key]) {
      throw new Error('Refusing HIAU demo startup with external integration credentials: ' + key);
    }
  }
}

export function isDemoHost(host: string | undefined | null) {
  return String(host || '').toLowerCase().replace(/:\d+$/, '') === DEMO_HOST;
}

/** Seed only the separate blank demonstration store, never staging/production. */
export function seedDemoUniversity(store: Operations) {
  if (!demoMode()) return;
  const key = 'hiau_isolated_demo_seed_v1';
  if (store.one('SELECT value FROM settings WHERE key=?', key)) return;
  const unrelatedAccounts = store.all(
    "SELECT id FROM users WHERE lower(email) NOT LIKE '%@hiau.invalid' LIMIT 1"
  );
  const unrelatedPrograms = store.all(
    "SELECT id FROM programs WHERE code NOT LIKE 'DEMO-%' LIMIT 1"
  );
  const unrelatedApplications = store.all(
    "SELECT id FROM applications WHERE number NOT LIKE 'DEMO-%' LIMIT 1"
  );
  if (unrelatedAccounts.length || unrelatedPrograms.length || unrelatedApplications.length)
    throw new Error('HIAU demo isolation violation: existing institutional data found. Refusing to seed.');

  const existing = new Map(store.users().map((u: any) => [String(u.email).toLowerCase(), u]));
  const profiles = DEMO_ROLES.map(person => ({
    id: existing.get(person.email)?.id || crypto.randomUUID(),
    email: person.email,
    name: person.name,
    role: person.role,
    title: person.label,
    department: 'Fictional Demonstration University',
  }));
  const user = (role: string) => profiles.find(p => p.role === role)!;
  const uuid = () => crypto.randomUUID();
  const timestamp = new Date().toISOString();
  store.saveUsers(profiles);
  // All fixtures below are fictional and deliberately use DEMO identifiers.
  store.transaction(() => {
    const program = uuid(), term = uuid(), firstCourse = uuid(), secondCourse = uuid();
    const firstSection = uuid(), secondSection = uuid(), applicant = uuid(), application = uuid(), student = uuid();
    const registrationOne = uuid(), registrationTwo = uuid(), invoice = uuid();
    store.run('INSERT INTO programs(id,code,title,required_credits,created_at) VALUES(?,?,?,?,?)',
      program, 'DEMO-IS', 'Fictional BSc Information Systems', 120, timestamp);
    store.run('INSERT INTO terms(id,code,title,start_date,end_date,status,max_credits,created_at) VALUES(?,?,?,?,?,?,?,?)',
      term, 'DEMO-2027-SPR', 'Fictional Spring Semester 2027', '2027-01-11', '2027-05-15', 'open', 21, timestamp);
    store.run('INSERT INTO courses(id,code,title,credits,fee_cents,created_at) VALUES(?,?,?,?,?,?)',
      firstCourse, 'DEMO-101', 'Introduction to Information Systems (Fictional)', 3, 7500, timestamp);
    store.run('INSERT INTO courses(id,code,title,credits,fee_cents,created_at) VALUES(?,?,?,?,?,?)',
      secondCourse, 'DEMO-110', 'University Research Methods (Fictional)', 3, 7500, timestamp);
    const elective = uuid();
    store.run('INSERT INTO courses(id,code,title,credits,fee_cents,created_at) VALUES(?,?,?,?,?,?)',
      elective, 'DEMO-120', 'Data Management (Fictional)', 3, 7500, timestamp);
    store.run('INSERT INTO sections(id,course_id,term_id,lecturer_id,code,capacity,delivery_mode,location,classroom,online_classroom,schedule,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
      uuid(), elective, term, user('dean').id, 'C', 24, 'classroom','Demo Campus','Room D-120','','Friday 10:00–12:00',timestamp);
    for (const course of [firstCourse, secondCourse, elective])
      store.run('INSERT INTO program_requirements(program_id,course_id) VALUES(?,?)',program,course);
    store.run('INSERT INTO sections(id,course_id,term_id,lecturer_id,code,capacity,delivery_mode,location,classroom,online_classroom,schedule,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
      firstSection, firstCourse, term, user('lecturer').id, 'A', 35, 'hybrid','Demo Campus','Room D-101','Demo Virtual Room','Monday 09:00–11:00',timestamp);
    store.run('INSERT INTO sections(id,course_id,term_id,lecturer_id,code,capacity,delivery_mode,location,classroom,online_classroom,schedule,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
      secondSection, secondCourse, term, user('lecturer').id, 'B', 30,'classroom','Demo Campus','Room D-110','','Wednesday 11:00–13:00',timestamp);
    store.run('INSERT INTO applications(id,number,full_name,email,phone,program_id,status,decision_note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
      application,'DEMO-APP-001',user('student').name,user('student').email,'DEMO ONLY',program,'admitted','Fictional admitted applicant',timestamp,timestamp);
    store.run('INSERT INTO applications(id,number,full_name,email,phone,program_id,status,decision_note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
      applicant,'DEMO-APP-002','Jordan Sample','jordan.sample@hiau.invalid','DEMO ONLY',program,'submitted','Fictional application awaiting admissions review',timestamp,timestamp);
    store.run('INSERT INTO students(id,user_id,application_id,student_number,full_name,email,program_id,admitted_term_id,status,financial_hold,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      student,user('student').id,application,'DEMO-STU-0001',user('student').name,user('student').email,program,term,'active',0,timestamp);
    for (const [registrationId, sectionId] of [[registrationOne,firstSection],[registrationTwo,secondSection]])
      store.run('INSERT INTO registrations(id,student_id,section_id,status,created_at,updated_at) VALUES(?,?,?,?,?,?)',
        registrationId,student,sectionId,'enrolled',timestamp,timestamp);
    store.run('INSERT INTO grade_schemes VALUES(?,?,?,?,?)',uuid(),'Fictional grading scale',JSON.stringify([
      {min:90,letter:'A',points:4,passed:true},{min:80,letter:'B',points:3,passed:true},
      {min:70,letter:'C',points:2,passed:true},{min:0,letter:'F',points:0,passed:false},
    ]),user('registrar').id,timestamp);
    store.run('INSERT INTO grades(id,registration_id,score,status,letter,points,passed,entered_by,published_by,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
      uuid(),registrationOne,86,'published','B',3,1,user('lecturer').id,user('registrar').id,timestamp);
    store.run('INSERT INTO invoices(id,student_id,term_id,number,amount_cents,due_date,posted_by,created_at) VALUES(?,?,?,?,?,?,?,?)',
      invoice,student,term,'DEMO-INV-0001',45000,'2027-02-01',user('bursar').id,timestamp);
    store.run('INSERT INTO invoice_lines(id,invoice_id,registration_id,description,amount_cents) VALUES(?,?,?,?,?)',
      uuid(),invoice,registrationOne,'Fictional tuition: DEMO-101',22500);
    store.run('INSERT INTO invoice_lines(id,invoice_id,registration_id,description,amount_cents) VALUES(?,?,?,?,?)',
      uuid(),invoice,registrationTwo,'Fictional tuition: DEMO-110',22500);
    store.run('INSERT INTO payments(id,invoice_id,reference,amount_cents,method,received_date,status,recorded_by,reviewed_by,review_note,created_at,reviewed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
      uuid(),invoice,'DEMO-RECEIPT-001',15000,'cash','2027-01-18','reconciled',user('bursar').id,user('super_admin').id,'Fictional payment. No funds were received.',timestamp,timestamp);
    store.run('INSERT INTO tasks(id,title,description,assignee_id,status,due_date,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)',
      uuid(),'Review fictional prospect application','Review DEMO-APP-002 and record the simulation decision.',user('admissions_officer').id,'todo','2027-01-15',user('super_admin').id,timestamp);
    store.run('INSERT INTO settings(key,value) VALUES(?,?)',key,JSON.stringify({seededAt:timestamp,fictional:true}));
    store.audit('system','DEMO_FIXTURES_SEEDED','demo',null,{fixtureVersion:1,fictional:true});
  });
}
