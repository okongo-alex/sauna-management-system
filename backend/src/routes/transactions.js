const express = require('express');
const router = express.Router();
const { getDb, uuidv4 } = require('../database');

// GET /api/transactions — list with filters
router.get('/', (req, res) => {
  const db = getDb();
  const { member_id, type, category, status, from_date, to_date, page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT t.*, m.name AS member_name
    FROM transactions t
    LEFT JOIN members m ON m.id = t.member_id
    WHERE 1=1
  `;
  const params = [];

  if (member_id) { query += ` AND t.member_id = ?`; params.push(member_id); }
  if (type) { query += ` AND t.type = ?`; params.push(type); }
  if (category) { query += ` AND t.category = ?`; params.push(category); }
  if (status) { query += ` AND t.status = ?`; params.push(status); }
  if (from_date) { query += ` AND DATE(t.logged_at) >= ?`; params.push(from_date); }
  if (to_date) { query += ` AND DATE(t.logged_at) <= ?`; params.push(to_date); }

  query += ` ORDER BY t.logged_at DESC LIMIT ? OFFSET ?`;
  params.push(Number(limit), Number(offset));

  const transactions = db.prepare(query).all(...params);

  // Summary stats
  const totals = db.prepare(`
    SELECT
      SUM(CASE WHEN type IN ('payment') THEN amount ELSE 0 END) AS total_revenue,
      SUM(CASE WHEN type = 'refund' THEN amount ELSE 0 END) AS total_refunds,
      COUNT(*) AS count
    FROM transactions WHERE status = 'completed'
  `).get();

  res.json({ data: transactions, totals, page: Number(page), limit: Number(limit) });
});

// GET /api/transactions/summary — revenue summary by period
router.get('/summary', (req, res) => {
  const db = getDb();
  const { period = 'monthly' } = req.query;

  let groupFormat;
  if (period === 'daily') groupFormat = `DATE(logged_at)`;
  else if (period === 'weekly') groupFormat = `strftime('%Y-W%W', logged_at)`;
  else groupFormat = `strftime('%Y-%m', logged_at)`;

  const summary = db.prepare(`
    SELECT
      ${groupFormat} AS period,
      SUM(CASE WHEN type = 'payment' THEN amount ELSE 0 END) AS revenue,
      SUM(CASE WHEN type = 'refund' THEN amount ELSE 0 END) AS refunds,
      COUNT(*) AS transaction_count
    FROM transactions
    WHERE status = 'completed'
    GROUP BY ${groupFormat}
    ORDER BY period DESC
    LIMIT 12
  `).all();

  res.json(summary);
});

// POST /api/transactions — manual transaction entry
router.post('/', (req, res) => {
  const db = getDb();
  const { member_id, type, category, amount, description, payment_method, reference_id, status = 'completed' } = req.body;

  if (!type || !category || !amount) {
    return res.status(400).json({ error: 'type, category and amount are required' });
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO transactions (id, member_id, type, category, amount, description, reference_id, payment_method, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, member_id || null, type, category, amount, description || null,
         reference_id || null, payment_method || null, status);

  res.status(201).json(db.prepare(`SELECT * FROM transactions WHERE id = ?`).get(id));
});

// PATCH /api/transactions/:id — update status (e.g., mark refunded)
router.patch('/:id', (req, res) => {
  const db = getDb();
  const { status } = req.body;
  db.prepare(`UPDATE transactions SET status = ? WHERE id = ?`).run(status, req.params.id);
  res.json(db.prepare(`SELECT * FROM transactions WHERE id = ?`).get(req.params.id));
});

module.exports = router;
