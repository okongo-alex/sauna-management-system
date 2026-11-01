const { getDb, uuidv4 } = require('../database');
const nodemailer = require('nodemailer');

/**
 * Create and persist a new alert (in-app notification).
 */
function createAlert({ recipient_id, recipient_type = 'member', type, title, message, channel = 'in-app', scheduled_for }) {
  const db = getDb();
  const id = uuidv4();
  const sent_at = channel === 'in-app' ? new Date().toISOString() : null;

  db.prepare(`
    INSERT INTO alerts (id, recipient_id, recipient_type, type, title, message, channel, sent_at, scheduled_for)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, recipient_id || null, recipient_type, type, title, message, channel, sent_at, scheduled_for || null);

  console.log(`[ALERT] [${channel}] → ${recipient_type}:${recipient_id || 'owner'} | ${title}`);
  return id;
}

async function sendClientEmail({ to, subject, message }) {
  if (!to) return { sent: false, reason: 'The client has no email address' };
  if (!process.env.SMTP_HOST) return { sent: false, reason: 'SMTP is not configured' };

  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    ...(process.env.SMTP_USER && process.env.SMTP_PASS
      ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }
      : {}),
  });

  try {
    await transporter.sendMail({
      from: process.env.ALERT_FROM || process.env.SMTP_USER,
      to,
      subject,
      text: message,
    });
    return { sent: true, reason: 'Email sent' };
  } catch (error) {
    console.error(`[EMAIL] Delivery failed: ${error.message}`);
    return { sent: false, reason: 'Email delivery failed' };
  }
}

/**
 * [CRON] Check memberships expiring in 1 or 3 days — send personalized alerts.
 */
function sendExpiryAlerts() {
  const db = getDb();

  ['1', '3', '7'].forEach(days => {
    const expiring = db.prepare(`
      SELECT mm.*, m.name AS member_name, m.email, mp.name AS plan_name
      FROM member_memberships mm
      JOIN members m ON m.id = mm.member_id
      JOIN membership_plans mp ON mp.id = mm.plan_id
      WHERE mm.status = 'active'
      AND DATE(mm.end_date) = DATE('now', '+${days} days')
    `).all();

    expiring.forEach(mm => {
      const alreadySent = db.prepare(`
        SELECT id FROM alerts
        WHERE recipient_id = ? AND type = 'expiry'
        AND DATE(created_at) = DATE('now')
        AND title LIKE ?
      `).get(mm.member_id, `%expires in ${days} day%`);

      if (!alreadySent) {
        createAlert({
          recipient_id: mm.member_id,
          recipient_type: 'member',
          type: 'expiry',
          title: `Your membership expires in ${days} day${days > 1 ? 's' : ''}`,
          message: `Hi ${mm.member_name}, your ${mm.plan_name} membership expires on ${mm.end_date}. Renew now to keep enjoying uninterrupted access!`,
          channel: 'in-app',
        });
      }
    });

    if (expiring.length > 0) {
      // Alert owner too
      createAlert({
        recipient_id: null,
        recipient_type: 'owner',
        type: 'expiry',
        title: `${expiring.length} membership(s) expiring in ${days} day${days > 1 ? 's' : ''}`,
        message: expiring.map(mm => `• ${mm.member_name} (${mm.plan_name}) — expires ${mm.end_date}`).join('\n'),
        channel: 'in-app',
      });
    }
  });
}

/**
 * [CRON] Mark past-due memberships as expired.
 */
function updateExpiredMemberships() {
  const db = getDb();
  const result = db.prepare(`
    UPDATE member_memberships
    SET status = 'expired'
    WHERE status = 'active' AND DATE(end_date) < DATE('now')
  `).run();

  if (result.changes > 0) {
    console.log(`[MEMBERSHIP] Marked ${result.changes} membership(s) as expired`);
    createAlert({
      recipient_id: null,
      recipient_type: 'owner',
      type: 'system',
      title: `${result.changes} membership(s) auto-expired`,
      message: `The system automatically expired ${result.changes} overdue membership(s). Review member accounts to follow up.`,
      channel: 'in-app',
    });
  }
}

/**
 * [CRON] Send reminders for sessions scheduled in the next 24 hours.
 */
function sendUpcomingSessionReminders() {
  const db = getDb();
  const upcoming = db.prepare(`
    SELECT s.*, m.name AS member_name
    FROM sessions s
    JOIN members m ON m.id = s.member_id
    WHERE s.status = 'scheduled'
    AND s.scheduled_start BETWEEN datetime('now') AND datetime('now', '+24 hours')
  `).all();

  upcoming.forEach(s => {
    const alreadySent = db.prepare(`
      SELECT id FROM alerts
      WHERE recipient_id = ? AND type = 'reminder'
      AND reference_id IS NULL
      AND DATE(created_at) = DATE('now')
      AND title LIKE '%Session Tomorrow%'
    `).get(s.member_id);

    if (!alreadySent) {
      createAlert({
        recipient_id: s.member_id,
        recipient_type: 'member',
        type: 'reminder',
        title: 'Session Tomorrow 🧖',
        message: `Hi ${s.member_name}! Reminder: you have a sauna session booked in ${s.room} tomorrow at ${s.scheduled_start.split('T')[1]?.slice(0,5) || s.scheduled_start}. See you there!`,
        channel: 'in-app',
      });
    }
  });
}

/**
 * [CRON] Hourly — send 1-hour-before session reminders.
 */
function sendHourlySessionReminders() {
  const db = getDb();
  const upcoming = db.prepare(`
    SELECT s.*, m.name AS member_name
    FROM sessions s
    JOIN members m ON m.id = s.member_id
    WHERE s.status = 'scheduled'
    AND s.scheduled_start BETWEEN datetime('now', '+55 minutes') AND datetime('now', '+65 minutes')
  `).all();

  upcoming.forEach(s => {
    createAlert({
      recipient_id: s.member_id,
      recipient_type: 'member',
      type: 'reminder',
      title: 'Session in 1 Hour! ⏰',
      message: `Hi ${s.member_name}! Your sauna session in ${s.room} starts in about 1 hour. Get ready!`,
      channel: 'in-app',
    });
  });
}

/**
 * [CRON] Owner daily summary alert at 06:00.
 */
function sendOwnerDailySummary() {
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];

  const sessionCount = db.prepare(`SELECT COUNT(*) AS cnt FROM sessions WHERE DATE(scheduled_start) = ?`).get(today).cnt;
  const revenueYesterday = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
    WHERE type = 'payment' AND status = 'completed' AND DATE(logged_at) = DATE('now', '-1 day')
  `).get().total;
  const expiringToday = db.prepare(`
    SELECT COUNT(*) AS cnt FROM member_memberships WHERE status = 'active' AND DATE(end_date) = ?
  `).get(today).cnt;

  createAlert({
    recipient_id: null,
    recipient_type: 'owner',
    type: 'system',
    title: `📊 Daily Summary — ${today}`,
    message: [
      `Sessions scheduled today: ${sessionCount}`,
      `Revenue yesterday: $${revenueYesterday.toFixed(2)}`,
      `Memberships expiring today: ${expiringToday}`,
    ].join('\n'),
    channel: 'in-app',
  });
}

module.exports = {
  createAlert,
  sendClientEmail,
  sendExpiryAlerts,
  updateExpiredMemberships,
  sendUpcomingSessionReminders,
  sendHourlySessionReminders,
  sendOwnerDailySummary,
};
