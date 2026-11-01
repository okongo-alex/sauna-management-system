const { getDb, uuidv4 } = require('../database');

/**
 * Core utility for logging any financial transaction.
 * Called automatically on membership purchase, walk-in checkout, etc.
 */
function logTransaction({ member_id, type, category, amount, description, reference_id, payment_method, status = 'completed', currency = 'USD' }) {
  const db = getDb();
  const id = uuidv4();
  db.prepare(`
    INSERT INTO transactions (id, member_id, type, category, amount, currency, description, reference_id, payment_method, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, member_id || null, type, category, amount, currency, description || null, reference_id || null, payment_method || null, status);

  console.log(`[FINANCE] ${type.toUpperCase()} | ${category} | $${amount} | ${description || ''}`);
  return id;
}

/**
 * Get revenue summary stats.
 */
function getRevenueSummary({ from_date, to_date } = {}) {
  const db = getDb();
  let query = `
    SELECT
      COALESCE(SUM(CASE WHEN type = 'payment' THEN amount ELSE 0 END), 0) AS total_revenue,
      COALESCE(SUM(CASE WHEN type = 'refund' THEN amount ELSE 0 END), 0) AS total_refunds,
      COUNT(*) AS transaction_count,
      COUNT(DISTINCT member_id) AS unique_members
    FROM transactions WHERE status = 'completed'
  `;
  const params = [];
  if (from_date) { query += ` AND DATE(logged_at) >= ?`; params.push(from_date); }
  if (to_date) { query += ` AND DATE(logged_at) <= ?`; params.push(to_date); }
  return db.prepare(query).get(...params);
}

module.exports = { logTransaction, getRevenueSummary };
