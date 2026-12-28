CREATE TABLE signatures (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  country       TEXT,
  note          TEXT NOT NULL,
  website       TEXT,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  created_at    TEXT NOT NULL
);
