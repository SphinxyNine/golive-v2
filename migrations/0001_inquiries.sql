CREATE TABLE inquiries (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  business_name TEXT NOT NULL,
  inquiry_type TEXT NOT NULL,
  package_id TEXT,
  services TEXT,
  message TEXT NOT NULL,
  email_status TEXT NOT NULL DEFAULT 'pending' CHECK (email_status IN ('pending', 'accepted', 'failed')),
  notification_id TEXT,
  confirmation_id TEXT
);
