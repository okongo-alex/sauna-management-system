/**
 * seed.js — Populate the database with realistic demo data.
 * Run: node src/seed.js
 */
const { getDb, uuidv4 } = require('./database');
const { logTransaction } = require('./services/transactionService');
const { createAlert } = require('./services/alertService');

const db = getDb();

console.log('🌱 Seeding Sauna Management System...\n');

// ── Membership Plans ──────────────────────────────────────────────────────────
const plans = [
  { id: uuidv4(), name: 'Day Pass', description: 'Single day unlimited access', price: 25, duration_days: 1, sessions_limit: 1, features: '["Full sauna access","Towel included"]' },
  { id: uuidv4(), name: 'Monthly Basic', description: 'Unlimited sessions for 30 days', price: 89, duration_days: 30, sessions_limit: null, features: '["Unlimited sessions","Locker access"]' },
  { id: uuidv4(), name: 'Monthly Premium', description: 'Premium 30-day access with perks', price: 149, duration_days: 30, sessions_limit: null, features: '["Unlimited sessions","Towels & robe","Guest pass x2","Priority booking"]' },
  { id: uuidv4(), name: 'Annual VIP', description: 'Full-year membership with all perks', price: 999, duration_days: 365, sessions_limit: null, features: '["365 days","Towels & robe","Unlimited guest passes","Personal locker","Massage discount 20%"]' },
  { id: uuidv4(), name: '10-Session Pack', description: 'Pre-paid pack of 10 sessions', price: 199, duration_days: 90, sessions_limit: 10, features: '["Valid 90 days","Any room","Flexible scheduling"]' },
];

const planInsert = db.prepare(`INSERT OR IGNORE INTO membership_plans (id, name, description, price, duration_days, sessions_limit, features) VALUES (?, ?, ?, ?, ?, ?, ?)`);
plans.forEach(p => planInsert.run(p.id, p.name, p.description, p.price, p.duration_days, p.sessions_limit, p.features));
console.log(`✅ ${plans.length} membership plans created`);

// ── Members ───────────────────────────────────────────────────────────────────
const members = [
  { id: uuidv4(), name: 'Alice Kariuki', email: 'alice@example.com', phone: '+254701001001', date_of_birth: '1990-03-14', health_notes: 'No restrictions' },
  { id: uuidv4(), name: 'Bob Otieno', email: 'bob@example.com', phone: '+254702002002', date_of_birth: '1985-07-22', health_notes: 'Mild hypertension — max 15 min per session' },
  { id: uuidv4(), name: 'Carol Wanjiku', email: 'carol@example.com', phone: '+254703003003', date_of_birth: '1995-11-08', health_notes: null },
  { id: uuidv4(), name: 'David Mutua', email: 'david@example.com', phone: '+254704004004', date_of_birth: '1978-01-30', health_notes: null },
  { id: uuidv4(), name: 'Eva Njoroge', email: 'eva@example.com', phone: '+254705005005', date_of_birth: '2000-05-19', health_notes: 'Allergic to eucalyptus oil' },
];

const memberInsert = db.prepare(`INSERT OR IGNORE INTO members (id, name, email, phone, date_of_birth, health_notes) VALUES (?, ?, ?, ?, ?, ?)`);
members.forEach(m => memberInsert.run(m.id, m.name, m.email, m.phone, m.date_of_birth, m.health_notes));
console.log(`✅ ${members.length} members created`);

// ── Assign Memberships ────────────────────────────────────────────────────────
const today = new Date();
const toDate = (d) => d.toISOString().split('T')[0];
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);

const membershipAssignments = [
  { member: members[0], plan: plans[1], start: addDays(today, -20) },   // Monthly Basic — ongoing
  { member: members[1], plan: plans[2], start: addDays(today, -25) },   // Monthly Premium — ongoing
  { member: members[2], plan: plans[3], start: addDays(today, -60) },   // Annual VIP
  { member: members[3], plan: plans[1], start: addDays(today, -28) },   // Monthly Basic — expiring in 2 days!
  { member: members[4], plan: plans[4], start: addDays(today, -10) },   // 10-session pack
];

const mmInsert = db.prepare(`INSERT OR IGNORE INTO member_memberships (id, member_id, plan_id, start_date, end_date, sessions_used) VALUES (?, ?, ?, ?, ?, ?)`);
membershipAssignments.forEach(({ member, plan, start }) => {
  const end = addDays(start, plan.duration_days);
  const mmId = uuidv4();
  mmInsert.run(mmId, member.id, plan.id, toDate(start), toDate(end), Math.floor(Math.random() * 3));

  // Auto log payment
  logTransaction({
    member_id: member.id,
    type: 'payment',
    category: 'membership',
    amount: plan.price,
    description: `${plan.name} (${toDate(start)} → ${toDate(end)})`,
    reference_id: mmId,
    payment_method: ['card', 'cash', 'mobile'][Math.floor(Math.random() * 3)],
  });
});
console.log(`✅ ${membershipAssignments.length} memberships assigned`);

// ── Equipment ─────────────────────────────────────────────────────────────────
const equipment = [
  { id: uuidv4(), name: 'Steam Room - Male', type: 'room', location: 'Ground Floor', status: 'operational' },
  { id: uuidv4(), name: 'Steam Room - Female', type: 'room', location: 'Ground Floor', status: 'operational' },
  { id: uuidv4(), name: 'Massage Room - Male', type: 'room', location: 'Ground Floor', status: 'operational' },
  { id: uuidv4(), name: 'Massage Room - Female', type: 'room', location: 'Ground Floor', status: 'operational' },
  { id: uuidv4(), name: 'Harvia Electric Heater #1', type: 'heater', location: 'Ground Floor', status: 'operational', last_serviced: toDate(addDays(today, -30)) },
  { id: uuidv4(), name: 'Harvia Electric Heater #2', type: 'heater', location: 'Ground Floor', status: 'operational', last_serviced: toDate(addDays(today, -45)) },
];

const eqInsert = db.prepare(`INSERT OR IGNORE INTO equipment (id, name, type, location, status, last_serviced, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`);
equipment.forEach(e => eqInsert.run(e.id, e.name, e.type, e.location || null, e.status, e.last_serviced || null, e.notes || null));
console.log(`✅ ${equipment.length} equipment items created`);

// ── Sessions (past + future) ───────────────────────────────────────────────────
const sessionData = [
  { member: members[0], room: 'Steam Room - Male', start: addDays(today, -2), status: 'completed' },
  { member: members[1], room: 'Steam Room - Male', start: addDays(today, -1), status: 'completed' },
  { member: members[2], room: 'Steam Room - Female', start: today, status: 'active' },
  { member: members[3], room: 'Steam Room - Male', start: addDays(today, 0), status: 'scheduled' },
  { member: members[4], room: 'Steam Room - Female', start: addDays(today, 1), status: 'scheduled' },
  { member: members[0], room: 'Massage Room - Female', start: addDays(today, 3), status: 'scheduled' },
];

const sInsert = db.prepare(`INSERT OR IGNORE INTO sessions (id, member_id, room, scheduled_start, scheduled_end, actual_checkin, status) VALUES (?, ?, ?, ?, ?, ?, ?)`);
sessionData.forEach(({ member, room, start, status }) => {
  const startISO = new Date(start.setHours(10, 0, 0, 0)).toISOString();
  const endISO = new Date(start.getTime() + 60 * 60 * 1000).toISOString();
  const checkin = status === 'completed' || status === 'active' ? startISO : null;
  sInsert.run(uuidv4(), member.id, room, startISO, endISO, checkin, status);
});
console.log(`✅ ${sessionData.length} sessions created`);

// ── Staff Tasks ───────────────────────────────────────────────────────────────
const tasks = [
  { title: 'Refill essential oil diffusers', priority: 'normal', due_date: toDate(today) },
  { title: 'Inspect steam room ventilation', priority: 'high', due_date: toDate(addDays(today, 1)), description: 'Check airflow and temperature controls in both steam rooms' },
  { title: 'Clean changing room lockers', priority: 'normal', due_date: toDate(today) },
  { title: 'Check towel inventory', priority: 'low', due_date: toDate(addDays(today, 2)) },
  { title: 'Schedule quarterly equipment maintenance', priority: 'urgent', due_date: toDate(addDays(today, 5)) },
];

const tInsert = db.prepare(`INSERT OR IGNORE INTO staff_tasks (id, title, description, priority, due_date) VALUES (?, ?, ?, ?, ?)`);
tasks.forEach(t => tInsert.run(uuidv4(), t.title, t.description || null, t.priority, t.due_date));
console.log(`✅ ${tasks.length} staff tasks created`);

// ── Sample Alerts ─────────────────────────────────────────────────────────────
createAlert({ recipient_id: null, recipient_type: 'owner', type: 'system', title: '🎉 System Ready', message: 'Sauna Management System is live and operational. Welcome aboard!', channel: 'in-app' });
createAlert({ recipient_id: members[3].id, recipient_type: 'member', type: 'expiry', title: 'Membership Expiring Soon', message: `Hi ${members[3].name}, your Monthly Basic membership expires in 2 days. Renew now to avoid interruption!`, channel: 'in-app' });
createAlert({ recipient_id: null, recipient_type: 'owner', type: 'expiry', title: '1 membership expiring in 2 days', message: `• ${members[3].name} (Monthly Basic)`, channel: 'in-app' });
console.log(`✅ Sample alerts created`);

console.log('\n🎉 Seeding complete! Start the server with: npm run dev');
