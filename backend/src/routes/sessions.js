const express = require('express');
const router = express.Router();
const { getDb, uuidv4 } = require('../database');
const { logTransaction } = require('../services/transactionService');
const { createAlert, sendClientEmail } = require('../services/alertService');

const BOOKABLE_ROOMS = new Set([
  'Steam Room - Male',
  'Steam Room - Female',
  'Massage Room - Male',
  'Massage Room - Female',
]);

function getGuestDetails(notes) {
  if (!notes?.startsWith('guest:')) return {};
  try {
    return JSON.parse(notes.slice(6));
  } catch {
    return {};
  }
}

// GET /api/sessions — list sessions with filters
router.get('/', (req, res) => {
  const db = getDb();
  const { date, status, member_id, room } = req.query;

  let query = `
    SELECT s.*, m.name AS member_name, m.email AS member_email
    FROM sessions s
    LEFT JOIN members m ON m.id = s.member_id
    WHERE 1=1
  `;
  const params = [];

  if (date) {
    query += ` AND DATE(s.scheduled_start) = ?`;
    params.push(date);
  }
  if (status) { query += ` AND s.status = ?`; params.push(status); }
  if (member_id) { query += ` AND s.member_id = ?`; params.push(member_id); }
  if (room) { query += ` AND s.room = ?`; params.push(room); }

  query += ` ORDER BY s.scheduled_start ASC`;

  res.json(db.prepare(query).all(...params));
});

// GET /api/sessions/today — today's schedule
router.get('/today', (req, res) => {
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];
  const sessions = db.prepare(`
    SELECT s.*, m.name AS member_name
    FROM sessions s
    LEFT JOIN members m ON m.id = s.member_id
    WHERE DATE(s.scheduled_start) = ?
    ORDER BY s.scheduled_start ASC
  `).all(today);
  res.json(sessions);
});

// GET /api/sessions/:id
router.get('/:id', (req, res) => {
  const db = getDb();
  const session = db.prepare(`
    SELECT s.*, m.name AS member_name, m.email AS member_email, m.phone AS member_phone
    FROM sessions s LEFT JOIN members m ON m.id = s.member_id
    WHERE s.id = ?
  `).get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(session);
});

// POST /api/sessions — book a session + send booking alert
router.post('/', (req, res) => {
  const db = getDb();
  const { member_id, room, scheduled_start, scheduled_end, notes } = req.body;

  if (!room || !scheduled_start || !scheduled_end) {
    return res.status(400).json({ error: 'room, scheduled_start and scheduled_end are required' });
  }
  if (!BOOKABLE_ROOMS.has(room)) {
    return res.status(400).json({ error: `room must be one of: ${[...BOOKABLE_ROOMS].join(', ')}` });
  }

  // Conflict check for the room
  const conflict = db.prepare(`
    SELECT id FROM sessions
    WHERE room = ? AND status NOT IN ('cancelled','completed')
    AND NOT (scheduled_end <= ? OR scheduled_start >= ?)
  `).get(room, scheduled_start, scheduled_end);

  if (conflict) {
    return res.status(409).json({ error: `Room "${room}" is already booked during that time` });
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO sessions (id, member_id, room, scheduled_start, scheduled_end, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, member_id || null, room, scheduled_start, scheduled_end, notes || null);

  // Alert the member about their booking
  if (member_id) {
    const member = db.prepare(`SELECT name FROM members WHERE id = ?`).get(member_id);
    if (member) {
      createAlert({
        recipient_id: member_id,
        recipient_type: 'member',
        type: 'reminder',
        title: 'Session Booked!',
        message: `Hi ${member.name}, your sauna session in ${room} is booked for ${scheduled_start}. See you soon!`,
        channel: 'in-app',
      });
    }
  }

  res.status(201).json(db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id));
});

// PATCH /api/sessions/:id/checkin — check in
router.patch('/:id/checkin', (req, res) => {
  const db = getDb();
  const session = db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.status !== 'scheduled') {
    return res.status(400).json({ error: 'Can only check in a scheduled session' });
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE sessions SET status = 'active', actual_checkin = ? WHERE id = ?
  `).run(now, req.params.id);

  // Increment sessions_used on active membership
  if (session.member_id) {
    db.prepare(`
      UPDATE member_memberships
      SET sessions_used = sessions_used + 1
      WHERE member_id = ? AND status = 'active'
    `).run(session.member_id);
  }

  res.json(db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(req.params.id));
});

// PATCH /api/sessions/:id/checkout — check out + auto-log walk-in fee if no membership
router.patch('/:id/checkout', (req, res) => {
  const db = getDb();
  const { walk_in_fee, payment_method } = req.body;
  const session = db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE sessions SET status = 'completed', actual_checkout = ? WHERE id = ?
  `).run(now, req.params.id);

  // Auto-log a session fee for either a member or an unregistered guest.
  if (Number(walk_in_fee) > 0) {
    logTransaction({
      member_id: session.member_id || null,
      type: 'payment',
      category: 'session',
      amount: walk_in_fee,
      description: `${session.member_id ? 'Session' : 'Guest session'} fee — ${session.room}`,
      reference_id: req.params.id,
      payment_method: payment_method || 'cash',
      currency: 'KES',
    });
  }

  res.json(db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(req.params.id));
});

// POST /api/sessions/:id/notify — email an appointment reminder or missed-visit note.
router.post('/:id/notify', async (req, res) => {
  const db = getDb();
  const { type } = req.body;
  if (!['upcoming', 'missed'].includes(type)) {
    return res.status(400).json({ error: 'type must be upcoming or missed' });
  }

  const session = db.prepare(`
    SELECT s.*, m.name AS member_name, m.email AS member_email
    FROM sessions s LEFT JOIN members m ON m.id = s.member_id
    WHERE s.id = ?
  `).get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.status !== 'scheduled') {
    return res.status(400).json({ error: 'Only scheduled appointments can be notified' });
  }

  const now = Date.now();
  const start = new Date(session.scheduled_start).getTime();
  const end = new Date(session.scheduled_end).getTime();
  if (type === 'upcoming' && start <= now) {
    return res.status(400).json({ error: 'Upcoming reminders can only be sent before the appointment starts' });
  }
  if (type === 'missed' && end > now) {
    return res.status(400).json({ error: 'An appointment can only be marked missed after its scheduled end time' });
  }

  const guest = getGuestDetails(session.notes);
  const clientName = session.member_name || guest.name || 'Guest';
  const email = session.member_email || guest.email || null;
  const company = db.prepare(`SELECT name FROM company_profile WHERE id = 1`).get();
  const companyName = company?.name || 'Ember Sauna Club';
  const date = new Date(session.scheduled_start).toLocaleString('en', {
    dateStyle: 'full',
    timeStyle: 'short',
  });
  const title = type === 'upcoming' ? 'Appointment reminder' : 'Missed appointment';
  const message = type === 'upcoming'
    ? `Hi ${clientName}, this is a reminder of your appointment at ${companyName} on ${date} in ${session.room}. We look forward to seeing you.`
    : `Hi ${clientName}, we missed you at your ${companyName} appointment on ${date} in ${session.room}. Please contact us to reschedule.`;

  if (type === 'missed') {
    db.prepare(`UPDATE sessions SET status = 'no_show' WHERE id = ?`).run(session.id);
  }

  createAlert({
    recipient_id: session.member_id || null,
    recipient_type: session.member_id ? 'member' : 'guest',
    type: type === 'upcoming' ? 'reminder' : 'missed',
    title,
    message,
    channel: 'in-app',
  });

  const delivery = await sendClientEmail({
    to: email,
    subject: `${title} — ${companyName}`,
    message,
  });

  res.json({
    success: true,
    status: type === 'missed' ? 'no_show' : session.status,
    email_sent: delivery.sent,
    message: delivery.sent ? 'Email sent to client.' : `Staff alert saved; ${delivery.reason.toLowerCase()}.`,
  });
});

// PATCH /api/sessions/:id/cancel
router.patch('/:id/cancel', (req, res) => {
  const db = getDb();
  db.prepare(`UPDATE sessions SET status = 'cancelled' WHERE id = ?`).run(req.params.id);
  res.json({ message: 'Session cancelled', id: req.params.id });
});

module.exports = router;
