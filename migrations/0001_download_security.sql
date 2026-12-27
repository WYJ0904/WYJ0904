CREATE TABLE IF NOT EXISTS download_rate (
 ip_key TEXT NOT NULL,
 window_id INTEGER NOT NULL,
 count INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY (ip_key, window_id)
);
CREATE TABLE IF NOT EXISTS redeemed_token (
 token_hash TEXT PRIMARY KEY,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS redeemed_token_expiry ON redeemed_token(expires_at);
