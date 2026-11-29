# Moderation

Decision 13: reports act on their own. Three different students reporting a listing holds it (it leaves the feed and its page); three reporting a person pauses them (no new listings or chats). Nothing is deleted automatically. A person decides what happens next.

Moderators review cases on the Reports screen (`/moderation`, linked from the You tab for moderators only). Each decision needs a written reason and is saved in `moderation_log`, which the database refuses to edit or delete. Reporters are never shown, not even to moderators.

What the log protects against: the trigger refuses any row edit or delete, from the app or from SQL, so a bug or a careless query cannot rewrite history. It does not protect against someone holding the database owner login, who could truncate the table or drop the trigger. In production, the API should connect as a role that does not own the tables (Plan 5).

Known edge: a report filed in the same instant a moderator decides that listing can count as already handled, and that student cannot report it a second time. Rare; noted rather than engineered around.

A paused moderator loses the screen until another moderator reviews them. A moderator never sees cases about themselves.

## Making someone a moderator

Only with SQL, never through the app, so no bug can promote anyone. The person must have signed in once:

```sql
insert into moderators (member_id) select id from members where email = 'pid@vt.edu';
```

Remove with `delete from moderators where member_id = '<member id>';`. Their past decisions stay in the log.

## On the screen

- Hidden listing: **Put it back** (the reports were wrong; it needs three new reports to be hidden again) or **Close for good**.
- Paused person: **Lift the pause** or **Keep paused** (the pause stays, the case leaves the queue).
- A moderator cannot decide their own listing or account.

## With SQL

For anything the screen does not do yet. Locally:

```bash
docker compose exec db psql -U hokiehub -d hokiehub
```

## What is waiting

Held listings, with every report against them:

```sql
select l.id, l.title, l.kind, l.held_at, m.email as owner,
       r.reason, r.note, r.created_at as reported_at
from listings l
join members m on m.id = l.owner_id
join reports r on r.listing_id = l.id
where l.held_at is not null
order by l.held_at, r.created_at;
```

Paused people, with the reports against them:

```sql
select m.id, m.email, m.display_name, m.restricted_at, r.reason, r.note, r.created_at
from members m
join reports r on r.member_id = m.id
where m.restricted_at is not null
order by m.restricted_at, r.created_at;
```

Read the conversation behind a report about a person (only when investigating that report):

```sql
select c.id, l.title, msg.sender_id, msg.body, msg.sent_at
from conversations c
join listings l on l.id = c.listing_id
join messages msg on msg.conversation_id = c.id
where :reported_id in (c.asker_id, c.owner_id)
order by c.id, msg.sent_at;
```

Decide on the screen rather than with SQL, so every decision lands in the log.

## Rules for whoever does this

- Read only what the report is about. Chats are private; open one only to check a report about it.
- Never share a reporter's identity with the person reported.
- Read the log before deciding a similar case, so decisions stay consistent.
