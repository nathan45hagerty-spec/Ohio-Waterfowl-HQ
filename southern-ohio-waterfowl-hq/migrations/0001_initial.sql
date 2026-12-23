CREATE TABLE IF NOT EXISTS sightings (
  id TEXT PRIMARY KEY,
  species TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1 CHECK (count > 0),
  observed_at TEXT NOT NULL,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sightings_observed_at ON sightings(observed_at);
CREATE INDEX IF NOT EXISTS idx_sightings_species ON sightings(species);

CREATE TABLE IF NOT EXISTS saved_places (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  place_type TEXT NOT NULL CHECK (place_type IN ('blind','boat-ramp','scout')),
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);