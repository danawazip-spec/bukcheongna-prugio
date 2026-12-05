CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY,dedupe_key TEXT UNIQUE NOT NULL,payload TEXT NOT NULL,request_kind TEXT NOT NULL,inquiry TEXT NOT NULL,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS leads_expiry ON leads(expires_at);
CREATE INDEX IF NOT EXISTS leads_created ON leads(created_at);
CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,event TEXT NOT NULL,lead_id TEXT,payload TEXT,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS events_expiry ON events(expires_at);
CREATE TABLE IF NOT EXISTS rate_limits(id TEXT PRIMARY KEY,count INTEGER NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS rate_expiry ON rate_limits(expires_at);
