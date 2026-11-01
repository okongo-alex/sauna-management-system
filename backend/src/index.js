const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const path = require('path');
const { getDb } = require('./database');

try {
  process.loadEnvFile(path.join(__dirname, '..', '.env'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

// Routes
const membersRouter = require('./routes/members');
const membershipsRouter = require('./routes/memberships');
const sessionsRouter = require('./routes/sessions');
const transactionsRouter = require('./routes/transactions');
const alertsRouter = require('./routes/alerts');
const equipmentRouter = require('./routes/equipment');
const tasksRouter = require('./routes/tasks');
const dashboardRouter = require('./routes/dashboard');
const companyProfileRouter = require('./routes/companyProfile');

// Services
const alertService = require('./services/alertService');
const membershipService = require('./services/membershipService');

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logger
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ── Initialize DB on startup ─────────────────────────────────────────────────
getDb();
console.log('✅ Database initialized');

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/members', membersRouter);
app.use('/api/memberships', membershipsRouter);
app.use('/api/sessions', sessionsRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/equipment', equipmentRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/company-profile', companyProfileRouter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'Sauna Management System' });
});

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('❌ Error:', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// ── Scheduled Jobs ────────────────────────────────────────────────────────────

// Every day at 08:00 — check expiring memberships and fire alerts
cron.schedule('0 8 * * *', async () => {
  console.log('[CRON] Running membership expiry check...');
  membershipService.updateExpiredMemberships();
  alertService.sendExpiryAlerts();
  alertService.sendUpcomingSessionReminders();
});

// Every hour — check for today's sessions and send reminders (1hr before)
cron.schedule('0 * * * *', async () => {
  console.log('[CRON] Running hourly session reminder check...');
  alertService.sendHourlySessionReminders();
});

// Every day at 06:00 — owner daily summary
cron.schedule('0 6 * * *', async () => {
  console.log('[CRON] Sending owner daily summary...');
  alertService.sendOwnerDailySummary();
});

// ── Start server ──────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🧖 Sauna Management System running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log(`   API:    http://localhost:${PORT}/api/\n`);
});

module.exports = app;
