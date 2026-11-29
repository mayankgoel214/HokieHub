-- The admin screen for decision 13: a person reviews what the report thresholds did.

-- Who may moderate. Added by hand with SQL, never through the API, so no bug can make someone a moderator.
create table moderators (
    member_id  uuid primary key references members (id) on delete cascade,
    added_at   timestamptz not null default now()
);

-- When a person last decided this case. Reports before it are spent: a released listing needs
-- three new reports to be held again, so one person cannot re-hide it with a single report.
alter table listings add column reviewed_at timestamptz;
alter table members add column reviewed_at timestamptz;

-- Every decision, who took it and why. Plain ids, no foreign keys, so the record outlives a
-- deleted listing or account. Append only: see the trigger below.
create table moderation_log (
    id            uuid primary key,
    moderator_id  uuid not null,
    action        text not null check (action in ('RELEASE_LISTING', 'CLOSE_LISTING', 'LIFT_PAUSE', 'UPHOLD_PAUSE')),
    listing_id    uuid,
    member_id     uuid,
    target        text not null,
    reason        text not null check (char_length(btrim(reason)) between 1 and 500),
    created_at    timestamptz not null default now(),
    check ((listing_id is null) <> (member_id is null))
);

create index moderation_log_recent on moderation_log (created_at desc);

create function moderation_log_append_only() returns trigger language plpgsql as $$
begin
    raise exception 'moderation_log is append only' using errcode = 'insufficient_privilege';
end $$;

create trigger moderation_log_no_changes
    before update or delete on moderation_log
    for each row execute function moderation_log_append_only();
