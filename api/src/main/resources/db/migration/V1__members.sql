-- A member is a person who signed in with a confirmed @vt.edu address.
-- The id is the Supabase Auth user id (the JWT subject), so there is no second account system.
create table members (
    id            uuid primary key,
    email         text not null unique,
    display_name  text not null check (char_length(display_name) between 1 and 60),
    joined_at     timestamptz not null default now(),
    last_seen_at  timestamptz not null default now(),
    -- stored lowercase so uniqueness cannot be dodged with capitals
    constraint members_email_lowercase check (email = lower(email)),
    constraint members_email_is_vt check (email ~ '^[^@\s]+@vt\.edu$')
);
