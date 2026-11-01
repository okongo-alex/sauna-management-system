const express = require('express');
const router = express.Router();
const { getDb, uuidv4 } = require('../database');

// GET /api/members — list all members (with optional search)
router.get('/', (req, res) => {
  const db = getDb();
  const { search, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT m.*,
           mm.status AS membership_status,
           mm.end_date AS membership_expires,
           mp.name AS plan_name
    FROM members m
    LEFT JOIN member_memberships mm ON mm.member_id = m.id AND mm.status = 'active'
    LEFT JOIN membership_plans mp ON mp.id = mm.plan_id
    WHERE m.archived_at IS NULL
  `;
  const params = [];

  if (search) {
    query += ` AND (m.name LIKE ? OR m.email LIKE ? OR m.phone LIKE ?)`;
    const s = `%${search}%`;
    params.push(s, s, s);
  }

  query += ` ORDER BY m.created_at DESC LIMIT ? OFFSET ?`;
  params.push(Number(limit), Number(offset));

  const members = db.prepare(query).all(...params);
  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM members WHERE archived_at IS NULL`).get().cnt;

  res.json({ data: members, total, page: Number(page), limit: Number(limit) });
});

// GET /api/members/:id — single member with full history
router.get('/:id', (req, res) => {
  const db = getDb();
  const member = db.prepare(`SELECT * FROM members WHERE id = ?`).get(req.params.id);
  if (!member) return res.status(404).json({ error: 'Member not found' });

  member.memberships = db.prepare(`
    SELECT mm.*, mp.name AS plan_name, mp.price, mp.sessions_limit
    FROM member_memberships mm
    JOIN membership_plans mp ON mp.id = mm.plan_id
    WHERE mm.member_id = ?
    ORDER BY mm.created_at DESC
  `).all(req.params.id);

  member.recent_sessions = db.prepare(`
    SELECT * FROM sessions WHERE member_id = ?
    ORDER BY scheduled_start DESC LIMIT 10
  `).all(req.params.id);

  member.recent_transactions = db.prepare(`
    SELECT * FROM transactions WHERE member_id = ?
    ORDER BY logged_at DESC LIMIT 10
  `).all(req.params.id);

  res.json(member);
});

// POST /api/members — create new member
router.post('/', (req, res) => {
  const db = getDb();
  const { name, email, phone, date_of_birth, health_notes, avatar_url } = req.body;

  if (!name || !email) {
    return res.status(400).json({ error: 'name and email are required' });
  }

  const existing = db.prepare(`SELECT id FROM members WHERE email = ?`).get(email);
  if (existing) return res.status(409).json({ error: 'A member with that email already exists' });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO members (id, name, email, phone, date_of_birth, health_notes, avatar_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, name, email, phone || null, date_of_birth || null, health_notes || null, avatar_url || null);

  const member = db.prepare(`SELECT * FROM members WHERE id = ?`).get(id);
  res.status(201).json(member);
});

// PUT /api/members/:id — update member
router.put('/:id', (req, res) => {
  const db = getDb();
  const { name, email, phone, date_of_birth, health_notes, avatar_url } = req.body;

  const member = db.prepare(`SELECT * FROM members WHERE id = ?`).get(req.params.id);
  if (!member) return res.status(404).json({ error: 'Member not found' });
  if (member.archived_at) return res.status(409).json({ error: 'Archived member profiles cannot be edited' });

  db.prepare(`
    UPDATE members
    SET name = COALESCE(?, name),
        email = COALESCE(?, email),
        phone = COALESCE(?, phone),
        date_of_birth = COALESCE(?, date_of_birth),
        health_notes = COALESCE(?, health_notes),
        avatar_url = COALESCE(?, avatar_url),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(name, email, phone, date_of_birth, health_notes, avatar_url, req.params.id);

  res.json(db.prepare(`SELECT * FROM members WHERE id = ?`).get(req.params.id));
});

// DELETE /api/members/:id — anonymize member and preserve historical activity
router.delete('/:id', (req, res) => {
  const db = getDb();
  const member = db.prepare(`SELECT * FROM members WHERE id = ?`).get(req.params.id);
  if (!member) return res.status(404).json({ error: 'Member not found' });
  if (member.archived_at) return res.status(409).json({ error: 'Member is already archived' });

  const archivedName = `Former member ${req.params.id.slice(0, 8)}`;
  const archivedEmail = `former-${req.params.id}@archived.invalid`;
  db.transaction(() => {
    db.prepare(`
      UPDATE member_memberships SET status = 'cancelled'
      WHERE member_id = ? AND status = 'active'
    `).run(req.params.id);
    db.prepare(`
      UPDATE sessions SET status = 'cancelled'
      WHERE member_id = ? AND status = 'scheduled' AND julianday(scheduled_start) > julianday('now')
    `).run(req.params.id);
    db.prepare(`
      UPDATE members
      SET name = ?, email = ?, phone = NULL, date_of_birth = NULL, health_notes = NULL,
          avatar_url = NULL, archived_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).run(archivedName, archivedEmail, req.params.id);
  })();

  res.json({ message: 'Member profile anonymized; historical activity retained', id: req.params.id });
});

module.exports = router;
