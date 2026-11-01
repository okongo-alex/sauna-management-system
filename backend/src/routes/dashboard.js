const express = require('express');
const router = express.Router();
const { getDb } = require('../database');

// GET /api/dashboard — owner overview stats
router.get('/', (req, res) => {
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];

  // Member stats
  const totalMembers = db.prepare(`SELECT COUNT(*) AS cnt FROM members WHERE archived_at IS NULL`).get().cnt;
  const activeMembers = db.prepare(`
    SELECT COUNT(DISTINCT mm.member_id) AS cnt FROM member_memberships mm
    JOIN members m ON m.id = mm.member_id
    WHERE mm.status = 'active' AND m.archived_at IS NULL
  `).get().cnt;
  const newMembersThisMonth = db.prepare(`
    SELECT COUNT(*) AS cnt FROM members WHERE archived_at IS NULL AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')
  `).get().cnt;

  // Today's sessions
  const todaySessions = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
      SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduled,
      SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END) AS no_show
    FROM sessions WHERE DATE(scheduled_start) = ?
  `).get(today);

  // Revenue stats
  const revenueToday = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total
    FROM transactions WHERE type = 'payment' AND status = 'completed' AND DATE(logged_at) = ?
  `).get(today).total;

  const revenueThisMonth = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total
    FROM transactions WHERE type = 'payment' AND status = 'completed'
    AND strftime('%Y-%m', logged_at) = strftime('%Y-%m', 'now')
  `).get().total;

  const revenueLastMonth = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total
    FROM transactions WHERE type = 'payment' AND status = 'completed'
    AND strftime('%Y-%m', logged_at) = strftime('%Y-%m', date('now', '-1 month'))
  `).get().total;

  // Expiring memberships (next 7 days)
  const expiringMemberships = db.prepare(`
    SELECT mm.*, m.name AS member_name, m.email, mp.name AS plan_name
    FROM member_memberships mm
    JOIN members m ON m.id = mm.member_id
    JOIN membership_plans mp ON mp.id = mm.plan_id
    WHERE mm.status = 'active'
    AND DATE(mm.end_date) BETWEEN DATE('now') AND DATE('now', '+7 days')
    ORDER BY mm.end_date ASC
  `).all();

  // Unread alerts count
  const unreadAlerts = db.prepare(`SELECT COUNT(*) AS cnt FROM alerts WHERE is_read = 0`).get().cnt;

  // Equipment issues
  const equipmentIssues = db.prepare(`
    SELECT * FROM equipment WHERE status != 'operational'
  `).all();

  // Pending tasks
  const pendingTasks = db.prepare(`
    SELECT COUNT(*) AS cnt FROM staff_tasks WHERE status IN ('pending', 'in_progress')
  `).get().cnt;

  // Membership distribution
  const membershipDistribution = db.prepare(`
    SELECT mp.name, COUNT(*) AS count
    FROM member_memberships mm
    JOIN membership_plans mp ON mp.id = mm.plan_id
    WHERE mm.status = 'active'
    GROUP BY mp.name
    ORDER BY count DESC
  `).all();

  // Recent transactions (last 5)
  const recentTransactions = db.prepare(`
    SELECT t.*, m.name AS member_name
    FROM transactions t LEFT JOIN members m ON m.id = t.member_id
    ORDER BY t.logged_at DESC LIMIT 5
  `).all();

  res.json({
    members: { total: totalMembers, active: activeMembers, new_this_month: newMembersThisMonth },
    sessions: { today: todaySessions },
    revenue: {
      today: revenueToday,
      this_month: revenueThisMonth,
      last_month: revenueLastMonth,
      growth_pct: revenueLastMonth > 0
        ? (((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100).toFixed(1)
        : null,
    },
    alerts: { unread: unreadAlerts, expiring_memberships: expiringMemberships },
    equipment: { issues: equipmentIssues },
    tasks: { pending: pendingTasks },
    membership_distribution: membershipDistribution,
    recent_transactions: recentTransactions,
    generated_at: new Date().toISOString(),
  });
});

module.exports = router;
