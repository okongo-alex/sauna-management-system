const { getDb } = require('../database');

/**
 * Mark overdue memberships as expired and return count.
 */
function updateExpiredMemberships() {
  const db = getDb();
  const result = db.prepare(`
    UPDATE member_memberships
    SET status = 'expired'
    WHERE status = 'active' AND DATE(end_date) < DATE('now')
  `).run();
  return result.changes;
}

/**
 * Check if a member has an active membership with remaining sessions.
 */
function getMemberActiveMembership(member_id) {
  const db = getDb();
  return db.prepare(`
    SELECT mm.*, mp.name AS plan_name, mp.sessions_limit, mp.price
    FROM member_memberships mm
    JOIN membership_plans mp ON mp.id = mm.plan_id
    WHERE mm.member_id = ? AND mm.status = 'active'
    ORDER BY mm.end_date DESC
    LIMIT 1
  `).get(member_id);
}

/**
 * Check if member's session quota is exhausted.
 */
function hasSessionsRemaining(member_id) {
  const mm = getMemberActiveMembership(member_id);
  if (!mm) return false;
  if (mm.sessions_limit === null) return true; // unlimited
  return mm.sessions_used < mm.sessions_limit;
}

module.exports = { updateExpiredMemberships, getMemberActiveMembership, hasSessionsRemaining };
