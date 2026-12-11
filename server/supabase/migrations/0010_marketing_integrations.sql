-- Ad platform integrations: Meta, TikTok, Snapchat, Google (pixel + server Conversions API).
-- Safe to re-run.

create table if not exists marketing_integrations (
  platform text primary key check (platform in ('meta', 'tiktok', 'snapchat', 'google')),
  enabled boolean not null default false,
  -- Public IDs (they appear in the page source anyway)
  pixel_id text,                 -- Meta Pixel / TikTok Pixel code / Snap Pixel ID / GA4 Measurement ID (G-…)
  ads_conversion_id text,        -- Google Ads only: AW-123456789
  ads_conversion_label text,     -- Google Ads only: purchase conversion label
  domain_verification text,      -- Meta only: content of the facebook-domain-verification meta tag
  -- Secret: Conversions API token (GA4: Measurement Protocol API secret).
  -- Stored AES-256-GCM encrypted by the server with INTEGRATIONS_KEY; never sent to the browser.
  api_token_enc text,
  token_last4 text,
  test_event_code text,          -- Meta / TikTok "Test events" code; remove when live
  last_event_at timestamptz,
  last_event_name text,
  last_error text,
  last_error_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into marketing_integrations (platform) values ('meta'), ('tiktok'), ('snapchat'), ('google')
on conflict (platform) do nothing;

-- Recent server-side sends, for troubleshooting in Admin → Integrations (pruned to ~500 rows)
create table if not exists marketing_events_log (
  id bigserial primary key,
  platform text not null,
  event_name text not null,
  event_id text,
  ok boolean not null,
  http_status int,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists marketing_events_log_recent on marketing_events_log (created_at desc);

-- Ad click IDs, cookies and consent captured at checkout, so the Purchase event sent
-- after Paystack confirms can be matched to the ad the buyer clicked.
alter table orders add column if not exists tracking jsonb;

alter table marketing_integrations enable row level security;
alter table marketing_events_log enable row level security;
