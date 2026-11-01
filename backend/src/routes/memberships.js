const express = require('express');
const router = express.Router();
const { getDb, uuidv4 } = require('../database');
const { logTransaction } = require('../services/transactionService');
const { createAlert } = require('../services/alertService');

// GET /api/memberships/plans — all plans
router.get('/plans', (req, res) => {
  const db = getDb();
  const plans = db.prepare(`SELECT * FROM membership_plans WHERE is_active = 1 ORDER BY price ASC`).all();
  res.json(plans);
});

// POST /api/memberships/plans — create plan
router.post('/plans', (req, res) => {
  const db = getDb();
  const { name, description, price, duration_days, sessions_limit, features } = req.body;
  if (!name || !price || !duration_days) {
    return res.status(400).json({ error: 'name, price and duration_days are required' });
  }
  const id = uuidv4();
  db.prepare(`
    INSERT INTO membership_plans (id, name, description, price, duration_days, sessions_limit, features)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, name, description || null, price, duration_days,
         sessions_limit || null, features ? JSON.stringify(features) : null);
  res.status(201).json(db.prepare(`SELECT * FROM membership_plans WHERE id = ?`).get(id));
});

// GET /api/memberships — all member memberships
router.get('/', (req, res) => {
  const db = getDb();
  const { status, member_id } = req.query;
  let query = `
    SELECT mm.*, m.name AS member_name, m.email AS member_email, mp.name AS plan_name, mp.price
    FROM member_memberships mm
    JOIN members m ON m.id = mm.member_id
    JOIN membership_plans mp ON mp.id = mm.plan_id
    WHERE 1=1
  `;
  const params = [];
  if (status) { query += ` AND mm.status = ?`; params.push(status); }
  if (member_id) { query += ` AND mm.member_id = ?`; params.push(member_id); }
  query += ` ORDER BY mm.created_at DESC`;
  res.json(db.prepare(query).all(...params));
});

// POST /api/memberships — assign membership to member (auto-logs transaction + alert)
router.post('/', (req, res) => {
  const db = getDb();
  const { member_id, plan_id, start_date, payment_method = 'card' } = req.body;

  if (!member_id || !plan_id) {
    return res.status(400).json({ error: 'member_id and plan_id are required' });
  }

  const member = db.prepare(`SELECT * FROM members WHERE id = ?`).get(member_id);
  if (!member) return res.status(404).json({ error: 'Member not found' });

  const plan = db.prepare(`SELECT * FROM membership_plans WHERE id = ?`).get(plan_id);
  if (!plan) return res.status(404).json({ error: 'Plan not found' });

  const start = start_date || new Date().toISOString().split('T')[0];
  const end = new Date(new Date(start).getTime() + plan.duration_days * 86400000)
    .toISOString().split('T')[0];

  // Deactivate any existing active membership
  db.prepare(`
    UPDATE member_memberships SET status = 'cancelled'
    WHERE member_id = ? AND status = 'active'
  `).run(member_id);

  const id = uuidv4();
  db.prepare(`
    INSERT INTO member_memberships (id, member_id, plan_id, start_date, end_date)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, member_id, plan_id, start, end);

  // Auto-log financial transaction
  logTransaction({
    member_id,
    type: 'payment',
    category: 'membership',
    amount: plan.price,
    description: `Membership: ${plan.name} (${start} → ${end})`,
    reference_id: id,
    payment_method,
  });

  // Send welcome / confirmation alert
  createAlert({
    recipient_id: member_id,
    recipient_type: 'member',
    type: 'payment',
    title: `Membership Activated — ${plan.name}`,
    message: `Hi ${member.name}, your ${plan.name} membership is active from ${start} to ${end}. Enjoy your sauna sessions!`,
    channel: 'in-app',
  });

  res.status(201).json(db.prepare(`SELECT * FROM member_memberships WHERE id = ?`).get(id));
});

// PATCH /api/memberships/:id/status — update status
router.patch('/:id/status', (req, res) => {
  const db = getDb();
  const { status } = req.body;
  const allowed = ['active', 'expired', 'suspended', 'cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
  }
  const mm = db.prepare(`SELECT * FROM member_memberships WHERE id = ?`).get(req.params.id);
  if (!mm) return res.status(404).json({ error: 'Membership not found' });

  db.prepare(`UPDATE member_memberships SET status = ? WHERE id = ?`).run(status, req.params.id);
  res.json(db.prepare(`SELECT * FROM member_memberships WHERE id = ?`).get(req.params.id));
});

module.exports = router;
