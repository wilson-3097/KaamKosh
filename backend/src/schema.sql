-- Postgres 17. Every statement is idempotent, so applying this file again is safe.
-- Ids are identity integers, money is integer, times are timestamptz, due_date is date, JSON is jsonb.

CREATE TABLE IF NOT EXISTS shop (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('solo', 'team')),
  trade text NOT NULL DEFAULT 'general',
  team_code text
);

CREATE TABLE IF NOT EXISTS "user" (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_id integer NOT NULL REFERENCES shop (id),
  name text NOT NULL,
  name_spoken text,
  phone text UNIQUE,
  otp text,
  role text NOT NULL CHECK (role IN ('manager', 'technician', 'solo')),
  voice_day date,
  voice_count integer NOT NULL DEFAULT 0,
  no_voice_cap boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS customer (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_id integer NOT NULL REFERENCES shop (id),
  name text NOT NULL,
  name_spoken text,
  place text,
  phone text
);

CREATE TABLE IF NOT EXISTS machine (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_id integer NOT NULL REFERENCES shop (id),
  customer_id integer NOT NULL REFERENCES customer (id),
  label text NOT NULL,
  label_spoken text,
  plate text,
  plate_last4 text,
  details jsonb NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS job (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_id integer NOT NULL REFERENCES shop (id),
  number integer NOT NULL,
  customer_id integer REFERENCES customer (id),
  machine_id integer REFERENCES machine (id),
  complaint text,
  due_date date,
  assigned_to integer REFERENCES "user" (id),
  is_repeat boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'waiting_parts', 'completed')),
  total integer NOT NULL DEFAULT 0,
  payment text CHECK (payment IN ('received', 'pending')),
  work_type text,
  details jsonb NOT NULL DEFAULT '{}',
  created_by integer REFERENCES "user" (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  confirmed_by integer REFERENCES "user" (id),
  confirmed_at timestamptz,
  deleted_at timestamptz,
  deleted_by integer REFERENCES "user" (id),
  UNIQUE (shop_id, number)
);

CREATE TABLE IF NOT EXISTS job_update (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id integer NOT NULL REFERENCES job (id),
  user_id integer NOT NULL REFERENCES "user" (id),
  transcript text NOT NULL,
  diagnosis text,
  work_done text,
  parts jsonb,
  needs text,
  amount integer CHECK (amount IS NULL OR amount > 0),
  amount_kind text CHECK (amount_kind IN ('charged', 'estimate', 'total', 'payment', 'cost')),
  payment text CHECK (payment IN ('received', 'pending')),
  status text CHECK (status IN ('in_progress', 'waiting_parts', 'completed')),
  chosen_by text CHECK (chosen_by IN ('named', 'page', 'recent', 'choice')),
  decision text CHECK (decision IN ('pending', 'approved', 'sent_back')),
  decided_by integer REFERENCES "user" (id),
  decided_at timestamptz,
  reason text,
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  deleted_by integer REFERENCES "user" (id)
);

CREATE TABLE IF NOT EXISTS change_log (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entity text NOT NULL CHECK (entity IN ('job', 'update', 'customer', 'machine')),
  entity_id integer NOT NULL,
  field text NOT NULL,
  old_value text,
  new_value text,
  changed_by integer NOT NULL REFERENCES "user" (id),
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS session (
  id text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES "user" (id),
  context jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
-- hashed: id is sha256(token) in hex. Old rows (and old code, which inserts without it) keep id = the raw token.
ALTER TABLE session ADD COLUMN IF NOT EXISTS hashed boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS request_log (
  session_id text NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  client_id text NOT NULL,
  user_id integer NOT NULL REFERENCES "user" (id),
  mode text,
  source text,
  transcript text,
  intent text,
  outcome text,
  response text, -- the response as sent, as text: jsonb would reorder keys and a replay must match byte for byte
  ms_stt integer,
  ms_nlu integer,
  ms_total integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, client_id)
);

CREATE TABLE IF NOT EXISTS usage (
  day date NOT NULL,
  provider text NOT NULL,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, provider)
);

CREATE TABLE IF NOT EXISTS chat_message (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES "user" (id),
  role text NOT NULL CHECK (role IN ('user', 'app')),
  text text NOT NULL,
  query jsonb,
  result jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Added after the first deploy: ADD COLUMN IF NOT EXISTS reaches a database made by an older copy of this file.
-- place_spoken: the place in Devanagari. translations and complaint_t: free text in both scripts (gap doc D1),
-- {"<field>": {"hi": "...", "en": "..."}}, only the sides that passed the checks; the raw column stays as said.
-- the profile page: what the worker tells about themselves (photo is a small data: URL, see routes/profile.ts)
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS profession text;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS expertise text;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS areas text;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS photo text;
ALTER TABLE customer ADD COLUMN IF NOT EXISTS place_spoken text;
ALTER TABLE job_update ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}';
ALTER TABLE job ADD COLUMN IF NOT EXISTS complaint_t jsonb;
-- The language the sentence was said in (hi, en, kn, bn, ta), when the app or the speech engine said; null otherwise.
ALTER TABLE job_update ADD COLUMN IF NOT EXISTS lang text;
-- The route a client_id was claimed on: the same id on another route is refused, never replayed.
ALTER TABLE request_log ADD COLUMN IF NOT EXISTS route text;
-- passport_token: the public passport's link (P1 item 8), made by code on the first GET /api/me/work, never seeded.
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS passport_token text;

-- The hash of this file as last applied (db.ts). A start with the same file skips every statement here, so a restart
-- takes no table lock that a running request waits behind.
CREATE TABLE IF NOT EXISTS schema_version (
  id integer PRIMARY KEY CHECK (id = 1),
  hash text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Sign-ups waiting for their verify step, one row a mobile number: the pretend OTP the app shows (design 8, J3 to J5).
-- In the database, not in memory, so a restart or a deploy between the two steps does not drop it.
CREATE TABLE IF NOT EXISTS signup_pending (
  mobile text PRIMARY KEY,
  name text NOT NULL,
  otp text NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS shop_team_code ON shop (team_code);
CREATE UNIQUE INDEX IF NOT EXISTS user_passport_token ON "user" (passport_token);
CREATE INDEX IF NOT EXISTS job_shop_status ON job (shop_id, status);
CREATE INDEX IF NOT EXISTS job_shop_completed ON job (shop_id, completed_at);
CREATE INDEX IF NOT EXISTS job_machine ON job (machine_id);
CREATE INDEX IF NOT EXISTS job_customer ON job (customer_id);
CREATE INDEX IF NOT EXISTS job_update_job_created ON job_update (job_id, created_at);
CREATE INDEX IF NOT EXISTS job_update_kind_created ON job_update (amount_kind, created_at);
CREATE INDEX IF NOT EXISTS machine_shop ON machine (shop_id);
-- Added after the final review: the job page and every undo read change_log by entity; the chat reads its
-- messages by user; the purge (db.ts) deletes by time; the entries list reads customers by shop and machines
-- by customer.
CREATE INDEX IF NOT EXISTS change_log_entity ON change_log (entity, entity_id);
CREATE INDEX IF NOT EXISTS chat_message_user ON chat_message (user_id, id);
CREATE INDEX IF NOT EXISTS request_log_created ON request_log (created_at);
CREATE INDEX IF NOT EXISTS session_last_seen ON session (last_seen_at);
CREATE INDEX IF NOT EXISTS customer_shop ON customer (shop_id);
CREATE INDEX IF NOT EXISTS machine_customer ON machine (customer_id);

-- Row-level security on, no policies: the app's role owns the tables and is unaffected,
-- and Supabase's web API roles see nothing even if its Data API stays on.
ALTER TABLE shop ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine ENABLE ROW LEVEL SECURITY;
ALTER TABLE job ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_update ENABLE ROW LEVEL SECURITY;
ALTER TABLE change_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE session ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_message ENABLE ROW LEVEL SECURITY;
ALTER TABLE signup_pending ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_version ENABLE ROW LEVEL SECURITY;

-- Line items of a job: "TV repair 1000, tube light 200". One per task said with its price; the update that said them
-- owns them (an undo of the update removes them), and the job's total is the charged amount of that update.
CREATE TABLE IF NOT EXISTS job_item (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id integer NOT NULL REFERENCES job (id),
  update_id integer REFERENCES job_update (id),
  description text NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  minutes integer CHECK (minutes IS NULL OR minutes > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS job_item_job ON job_item (job_id) WHERE deleted_at IS NULL;
-- An item is either a priced task of the bill ('charge') or one of the things the work cost the shop ('cost'):
-- "fan 500, light 300, TV 1200 cost me". The cost items belong to the job's cost update.
ALTER TABLE job_item ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'charge' CHECK (kind IN ('charge', 'cost'));
ALTER TABLE job_item ENABLE ROW LEVEL SECURITY;

-- Money received so far (paid), how much of it came before the job was done (advance), the time of day of the visit,
-- and a part payment ("partial"). All derived from the updates, like total and payment.
ALTER TABLE job ADD COLUMN IF NOT EXISTS paid integer NOT NULL DEFAULT 0;
ALTER TABLE job ADD COLUMN IF NOT EXISTS advance integer NOT NULL DEFAULT 0;
ALTER TABLE job ADD COLUMN IF NOT EXISTS visit_time text;
-- Replaced only when it lacks 'partial', so a restart does not lock and re-check every job row.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'job_payment_check'
                 AND pg_get_constraintdef(oid) LIKE '%partial%') THEN
    ALTER TABLE job DROP CONSTRAINT IF EXISTS job_payment_check; ALTER TABLE job ADD CONSTRAINT job_payment_check
      CHECK (payment IN ('received', 'pending', 'partial')); END IF; END $$;

-- Read back, then save (voice-first plan, Phase 1b): a sentence the app asked to hold waits here, understood and
-- checked, until the app commits it, cancels it, or the server commits it after 20 seconds.
CREATE TABLE IF NOT EXISTS held_save (
  id text PRIMARY KEY,
  session_id text NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES "user" (id),
  shop_id integer NOT NULL REFERENCES shop (id),
  role text NOT NULL,
  client_id text NOT NULL,
  token text NOT NULL,
  input jsonb NOT NULL,
  understood jsonb,
  response text NOT NULL,
  state text NOT NULL DEFAULT 'held' CHECK (state IN ('held', 'committing', 'committed', 'cancelled')),
  result text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS held_save_open ON held_save (created_at) WHERE state = 'held';
CREATE UNIQUE INDEX IF NOT EXISTS held_save_once ON held_save (session_id, client_id);
ALTER TABLE held_save ENABLE ROW LEVEL SECURITY;

-- Phase 4: one internal trace per sentence, for learning and debugging. Never sent to the phone. Unlike request_log
-- it is not deleted with the session; it goes with its shop. "bank" holds the next choices (the other open jobs of
-- the customer, the other numbers said) that a quiet "nahi, doosra wala" takes from.
CREATE TABLE IF NOT EXISTS say_trace (
  id bigserial PRIMARY KEY,
  shop_id integer NOT NULL REFERENCES shop (id) ON DELETE CASCADE,
  user_id integer NOT NULL,
  client_id text NOT NULL,
  source text NOT NULL,
  heard text,
  intent text,
  outcome text,
  model jsonb,
  read jsonb,
  checked jsonb,
  notes jsonb,
  bank jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS say_trace_shop ON say_trace (shop_id, created_at);
ALTER TABLE say_trace ENABLE ROW LEVEL SECURITY;

-- Phase 5: the spellings the speech service gave for a customer or a vehicle that the shop then fixed ("Sharman ji"
-- for "Sharma ji"). They live on the row, so they go with it. At most five each, oldest first out.
ALTER TABLE customer ADD COLUMN IF NOT EXISTS aliases text[] NOT NULL DEFAULT '{}';
ALTER TABLE machine ADD COLUMN IF NOT EXISTS aliases text[] NOT NULL DEFAULT '{}';

-- Phase 6: the words exactly as heard (never cut) and the engine that heard them.
ALTER TABLE say_trace ADD COLUMN IF NOT EXISTS heard_raw text;
ALTER TABLE say_trace ADD COLUMN IF NOT EXISTS engine text;

-- Real-SMS codes asked for: one row a send. The provider keeps the code; ref names it there. Additive: an older
-- revision of the app ignores this table.
CREATE TABLE IF NOT EXISTS otp_request (
  id bigserial PRIMARY KEY,
  phone text NOT NULL,
  purpose text NOT NULL,
  provider text NOT NULL,
  ref text NOT NULL,
  ip text,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  used_at timestamptz
);
CREATE INDEX IF NOT EXISTS otp_request_phone ON otp_request (phone, created_at);
ALTER TABLE otp_request ENABLE ROW LEVEL SECURITY;

-- Community (docs/design/community-proposal-2026-12-13.html): members, what they post, and the pooled sample rates.
-- Additive: an older revision of the app ignores these tables.
CREATE TABLE IF NOT EXISTS community_member (
  user_id integer PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  area text NOT NULL,
  does text,
  show_phone boolean NOT NULL DEFAULT true,
  free_on date,
  joined_on date NOT NULL DEFAULT current_date
);
-- sample: a made-up member of the demo (seed.ts). Its user row can never log in, by any path (routes/auth.ts).
ALTER TABLE community_member ADD COLUMN IF NOT EXISTS sample boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS community_post (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('job_offer', 'part_have', 'part_ask')),
  text text NOT NULL,
  price_text text,
  trade text,
  job_id integer REFERENCES job (id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'taken')),
  taker_user_id integer REFERENCES "user" (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS community_post_job ON community_post (job_id) WHERE job_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS community_post_kind ON community_post (kind, status);
CREATE TABLE IF NOT EXISTS community_reply (
  post_id integer NOT NULL REFERENCES community_post (id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE IF NOT EXISTS community_rate (
  area text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('part', 'labour')),
  item text NOT NULL,
  low integer NOT NULL,
  high integer NOT NULL,
  reports integer NOT NULL,
  PRIMARY KEY (area, kind, item)
);
ALTER TABLE community_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_post ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_reply ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_rate ENABLE ROW LEVEL SECURITY;
