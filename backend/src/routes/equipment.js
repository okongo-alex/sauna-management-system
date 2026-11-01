const express = require('express');
const router = express.Router();
const { getDb, uuidv4 } = require('../database');

// GET /api/equipment
router.get('/', (req, res) => {
  const db = getDb();
  const { status, type } = req.query;
  let query = `SELECT * FROM equipment WHERE 1=1`;
  const params = [];
  if (status) { query += ` AND status = ?`; params.push(status); }
  if (type) { query += ` AND type = ?`; params.push(type); }
  query += ` ORDER BY name ASC`;
  res.json(db.prepare(query).all(...params));
});

// POST /api/equipment
router.post('/', (req, res) => {
  const db = getDb();
  const { name, type, location, status = 'operational', notes } = req.body;
  if (!name || !type) return res.status(400).json({ error: 'name and type are required' });
  const id = uuidv4();
  db.prepare(`INSERT INTO equipment (id, name, type, location, status, notes) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(id, name, type, location || null, status, notes || null);
  res.status(201).json(db.prepare(`SELECT * FROM equipment WHERE id = ?`).get(id));
});

// PATCH /api/equipment/:id — update status / maintenance
router.patch('/:id', (req, res) => {
  const db = getDb();
  const { status, notes, last_serviced } = req.body;
  db.prepare(`
    UPDATE equipment
    SET status = COALESCE(?, status),
        notes = COALESCE(?, notes),
        last_serviced = COALESCE(?, last_serviced)
    WHERE id = ?
  `).run(status, notes, last_serviced, req.params.id);
  res.json(db.prepare(`SELECT * FROM equipment WHERE id = ?`).get(req.params.id));
});

// DELETE /api/equipment/:id
router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare(`DELETE FROM equipment WHERE id = ?`).run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
