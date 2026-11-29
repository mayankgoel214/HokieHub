-- Report and block (decision 13). The thresholds act on their own: there is no moderator yet.

-- Set when three different students have reported a listing: it leaves the feed until reviewed.
alter table listings add column held_at timestamptz;
-- Set when three different students have reported a person: no new listings or chats.
alter table members add column restricted_at timestamptz;

create table reports (
    id           uuid primary key,
    reporter_id  uuid not null references members (id) on delete cascade,
    listing_id   uuid references listings (id) on delete cascade,
    member_id    uuid references members (id) on delete cascade,
    reason       text not null check (reason in (
                     'SCAM', 'FAKE_SUBLET', 'ABOVE_FACE_VALUE', 'PROHIBITED',
                     'HARASSMENT', 'IMPERSONATION', 'OTHER')),
    note         text not null default '' check (char_length(note) <= 500),
    created_at   timestamptz not null default now(),
    -- exactly one target, and never yourself
    check ((listing_id is null) <> (member_id is null)),
    check (member_id is distinct from reporter_id)
);

-- One report per student per target, so one person cannot reach the threshold alone.
create unique index reports_once_per_listing on reports (reporter_id, listing_id) where listing_id is not null;
create unique index reports_once_per_member on reports (reporter_id, member_id) where member_id is not null;
create index reports_listing on reports (listing_id) where listing_id is not null;
create index reports_member on reports (member_id) where member_id is not null;

create table blocks (
    blocker_id  uuid not null references members (id) on delete cascade,
    blocked_id  uuid not null references members (id) on delete cascade,
    created_at  timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    check (blocker_id <> blocked_id)
);

-- "Has either of us blocked the other?" is asked on every message; both directions are indexed.
create index blocks_blocked on blocks (blocked_id, blocker_id);

-- The feed reads only listings that are not held.
drop index listings_feed;
create index listings_feed on listings (status, created_at desc) where held_at is null;
