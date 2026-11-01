const express = require('express');
const router = express.Router();
const { getDb, uuidv4 } = require('../database');

// GET /api/tasks
router.get('/', (req, res) => {
  const db = getDb();
  const { status, priority, assigned_to } = req.query;
  let query = `SELECT * FROM staff_tasks WHERE 1=1`;
  const params = [];
  if (status) { query += ` AND status = ?`; params.push(status); }
  if (priority) { query += ` AND priority = ?`; params.push(priority); }
  if (assigned_to) { query += ` AND assigned_to = ?`; params.push(assigned_to); }
  query += ` ORDER BY CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'normal' THEN 3 ELSE 4 END, created_at ASC`;
  res.json(db.prepare(query).all(...params));
});

// POST /api/tasks
router.post('/', (req, res) => {
  const db = getDb();
  const { title, description, assigned_to, priority = 'normal', due_date } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });
  const id = uuidv4();
  db.prepare(`
    INSERT INTO staff_tasks (id, title, description, assigned_to, priority, due_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, title, description || null, assigned_to || null, priority, due_date || null);
  res.status(201).json(db.prepare(`SELECT * FROM staff_tasks WHERE id = ?`).get(id));
});

// PATCH /api/tasks/:id — update status, assignment
router.patch('/:id', (req, res) => {
  const db = getDb();
  const { status, priority, assigned_to, due_date } = req.body;
  const completed_at = status === 'done' ? new Date().toISOString() : null;
  db.prepare(`
    UPDATE staff_tasks
    SET status = COALESCE(?, status),
        priority = COALESCE(?, priority),
        assigned_to = COALESCE(?, assigned_to),
        due_date = COALESCE(?, due_date),
        completed_at = COALESCE(?, completed_at)
    WHERE id = ?
  `).run(status, priority, assigned_to, due_date, completed_at, req.params.id);
  res.json(db.prepare(`SELECT * FROM staff_tasks WHERE id = ?`).get(req.params.id));
});

// DELETE /api/tasks/:id
router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare(`DELETE FROM staff_tasks WHERE id = ?`).run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
