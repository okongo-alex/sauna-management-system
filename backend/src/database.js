const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = path.join(__dirname, '..', 'sauna.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    -- ─────────────────────────────────────────────
    --  MEMBERS
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS members (
      id            TEXT PRIMARY KEY,
      name          TEXT NOT NULL,
      email         TEXT UNIQUE NOT NULL,
      phone         TEXT,
      date_of_birth TEXT,
      health_notes  TEXT,
      avatar_url    TEXT,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ─────────────────────────────────────────────
    --  MEMBERSHIP PLANS
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS membership_plans (
      id             TEXT PRIMARY KEY,
      name           TEXT NOT NULL,
      description    TEXT,
      price          REAL NOT NULL,
      duration_days  INTEGER NOT NULL,
      sessions_limit INTEGER,           -- NULL = unlimited
      features       TEXT,              -- JSON array string
      is_active      INTEGER NOT NULL DEFAULT 1,
      created_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ─────────────────────────────────────────────
    --  MEMBER MEMBERSHIPS (subscriptions)
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS member_memberships (
      id          TEXT PRIMARY KEY,
      member_id   TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      plan_id     TEXT NOT NULL REFERENCES membership_plans(id),
      status      TEXT NOT NULL DEFAULT 'active',  -- active | expired | suspended | cancelled
      start_date  TEXT NOT NULL,
      end_date    TEXT NOT NULL,
      sessions_used INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ─────────────────────────────────────────────
    --  SESSIONS (sauna bookings)
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS sessions (
      id              TEXT PRIMARY KEY,
      member_id       TEXT REFERENCES members(id) ON DELETE SET NULL,
      room            TEXT NOT NULL,
      scheduled_start TEXT NOT NULL,
      scheduled_end   TEXT NOT NULL,
      actual_checkin  TEXT,
      actual_checkout TEXT,
      status          TEXT NOT NULL DEFAULT 'scheduled',  -- scheduled | active | completed | cancelled | no_show
      notes           TEXT,
      created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ─────────────────────────────────────────────
    --  FINANCIAL TRANSACTIONS
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS transactions (
      id             TEXT PRIMARY KEY,
      member_id      TEXT REFERENCES members(id) ON DELETE SET NULL,
      type           TEXT NOT NULL,   -- payment | refund | credit | fee | penalty
      category       TEXT NOT NULL,   -- membership | session | product | other
      amount         REAL NOT NULL,
      currency       TEXT NOT NULL DEFAULT 'USD',
      description    TEXT,
      reference_id   TEXT,            -- links to membership or session id
      payment_method TEXT,            -- cash | card | mobile | bank_transfer
      status         TEXT NOT NULL DEFAULT 'completed',  -- pending | completed | failed | refunded
      logged_at      TEXT NOT NULL DEFAULT (datetime('now')),
      created_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ─────────────────────────────────────────────
    --  ALERTS / NOTIFICATIONS
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS alerts (
      id           TEXT PRIMARY KEY,
      recipient_id TEXT,              -- member_id or NULL for owner alerts
      recipient_type TEXT NOT NULL DEFAULT 'member',  -- member | owner
      type         TEXT NOT NULL,     -- expiry | reminder | payment | promo | system
      title        TEXT NOT NULL,
      message      TEXT NOT NULL,
      channel      TEXT NOT NULL DEFAULT 'in-app',  -- in-app | email | sms
      is_read      INTEGER NOT NULL DEFAULT 0,
      sent_at      TEXT,
      scheduled_for TEXT,
      created_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ─────────────────────────────────────────────
    --  EQUIPMENT / ROOMS
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS equipment (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      type        TEXT NOT NULL,      -- room | heater | accessory
      location    TEXT,
      status      TEXT NOT NULL DEFAULT 'operational',  -- operational | maintenance | offline
      last_serviced TEXT,
      notes       TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ─────────────────────────────────────────────
    --  COMPANY PROFILE
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS company_profile (
      id            INTEGER PRIMARY KEY CHECK (id = 1),
      name          TEXT NOT NULL DEFAULT 'Ember Sauna Club',
      tagline       TEXT,
      email         TEXT,
      phone         TEXT,
      address       TEXT,
      logo_data_url TEXT,
      updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO company_profile (id, name, tagline)
    VALUES (1, 'Ember Sauna Club', 'Sauna & wellness');

    -- ─────────────────────────────────────────────
    --  STAFF TASKS
    -- ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS staff_tasks (
      id          TEXT PRIMARY KEY,
      title       TEXT NOT NULL,
      description TEXT,
      assigned_to TEXT,
      priority    TEXT NOT NULL DEFAULT 'normal',  -- low | normal | high | urgent
      status      TEXT NOT NULL DEFAULT 'pending', -- pending | in_progress | done | cancelled
      due_date    TEXT,
      completed_at TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ─────────────────────────────────────────────
    --  INDEXES
    -- ─────────────────────────────────────────────
    CREATE INDEX IF NOT EXISTS idx_sessions_member ON sessions(member_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions(scheduled_start);
    CREATE INDEX IF NOT EXISTS idx_transactions_member ON transactions(member_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(logged_at);
    CREATE INDEX IF NOT EXISTS idx_alerts_recipient ON alerts(recipient_id);
    CREATE INDEX IF NOT EXISTS idx_memberships_member ON member_memberships(member_id);
    CREATE INDEX IF NOT EXISTS idx_memberships_status ON member_memberships(status);
  `);
}

module.exports = { getDb, uuidv4 };
