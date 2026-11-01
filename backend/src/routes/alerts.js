const express = require('express');
const router = express.Router();
const { getDb, uuidv4 } = require('../database');

// GET /api/alerts — list alerts
router.get('/', (req, res) => {
  const db = getDb();
  const { recipient_id, recipient_type, type, is_read } = req.query;

  let query = `SELECT a.*, m.name AS recipient_name FROM alerts a LEFT JOIN members m ON m.id = a.recipient_id WHERE 1=1`;
  const params = [];

  if (recipient_id) { query += ` AND a.recipient_id = ?`; params.push(recipient_id); }
  if (recipient_type) { query += ` AND a.recipient_type = ?`; params.push(recipient_type); }
  if (type) { query += ` AND a.type = ?`; params.push(type); }
  if (is_read !== undefined) { query += ` AND a.is_read = ?`; params.push(Number(is_read)); }

  query += ` ORDER BY a.created_at DESC LIMIT 100`;
  res.json(db.prepare(query).all(...params));
});

// GET /api/alerts/unread-count
router.get('/unread-count', (req, res) => {
  const db = getDb();
  const result = db.prepare(`SELECT COUNT(*) AS count FROM alerts WHERE is_read = 0`).get();
  res.json(result);
});

// POST /api/alerts — create alert manually
router.post('/', (req, res) => {
  const db = getDb();
  const { recipient_id, recipient_type = 'member', type, title, message, channel = 'in-app', scheduled_for } = req.body;
  if (!type || !title || !message) {
    return res.status(400).json({ error: 'type, title, and message are required' });
  }
  const id = uuidv4();
  db.prepare(`
    INSERT INTO alerts (id, recipient_id, recipient_type, type, title, message, channel, scheduled_for)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, recipient_id || null, recipient_type, type, title, message, channel, scheduled_for || null);
  res.status(201).json(db.prepare(`SELECT * FROM alerts WHERE id = ?`).get(id));
});

// PATCH /api/alerts/:id/read — mark as read
router.patch('/:id/read', (req, res) => {
  const db = getDb();
  db.prepare(`UPDATE alerts SET is_read = 1 WHERE id = ?`).run(req.params.id);
  res.json({ success: true });
});

// PATCH /api/alerts/read-all — mark all as read
router.patch('/read-all', (req, res) => {
  const db = getDb();
  const { recipient_id } = req.body;
  if (recipient_id) {
    db.prepare(`UPDATE alerts SET is_read = 1 WHERE recipient_id = ?`).run(recipient_id);
  } else {
    db.prepare(`UPDATE alerts SET is_read = 1`).run();
  }
  res.json({ success: true });
});

// DELETE /api/alerts/:id
router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare(`DELETE FROM alerts WHERE id = ?`).run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
