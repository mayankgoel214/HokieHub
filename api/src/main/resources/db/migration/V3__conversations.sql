-- One conversation per listing and asker. The listing's owner is the other side, so a stranger
-- can only ever talk to a student about something that student posted.
create table conversations (
    id                uuid primary key,
    listing_id        uuid not null references listings (id) on delete cascade,
    asker_id          uuid not null references members (id) on delete cascade,
    owner_id          uuid not null references members (id) on delete cascade,
    created_at        timestamptz not null default now(),
    last_message_at   timestamptz,
    asker_read_at     timestamptz,
    owner_read_at     timestamptz,
    unique (listing_id, asker_id),
    check (asker_id <> owner_id)
);

create index conversations_asker on conversations (asker_id, last_message_at desc nulls last);
create index conversations_owner on conversations (owner_id, last_message_at desc nulls last);

create table messages (
    id               uuid primary key,
    conversation_id  uuid not null references conversations (id) on delete cascade,
    sender_id        uuid not null references members (id) on delete cascade,
    body             text not null check (char_length(body) between 1 and 2000),
    sent_at          timestamptz not null default now()
);

create index messages_thread on messages (conversation_id, sent_at, id);

-- A message can only come from one of the two people in its conversation, even on a path
-- that skips the service.
create function message_sender_is_participant() returns trigger language plpgsql as $$
begin
    if not exists (
        select 1 from conversations c
        where c.id = new.conversation_id and new.sender_id in (c.asker_id, c.owner_id)
    ) then
        raise exception 'sender is not in this conversation' using errcode = 'check_violation';
    end if;
    return new;
end $$;

create trigger messages_sender_is_participant
    before insert on messages
    for each row execute function message_sender_is_participant();
