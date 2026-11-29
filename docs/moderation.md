# Moderation, until there is an admin screen

Decision 13: reports act on their own. Three different students reporting a listing holds it (it leaves the feed and its page); three reporting a person pauses them (no new listings or chats). Nothing is deleted automatically. A person decides what happens next.

Until there is an admin screen, review is done with SQL against the database. Locally that is:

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

## Deciding

The reports were wrong: put the listing back, or lift the pause. The reports stay as a record.

```sql
update listings set held_at = null where id = '<listing id>';
update members set restricted_at = null where id = '<member id>';
```

The reports were right: close the listing (it never returns to the feed) and leave the person paused.

```sql
update listings set status = 'CLOSED', held_at = null where id = '<listing id>';
```

## Rules for whoever does this

- Read only what the report is about. Chats are private; open one only to check a report about it.
- Never share a reporter's identity with the person reported.
- Write down each decision (date, listing or person, outcome, why) somewhere outside the database, so decisions stay consistent.
- An admin screen with these same queries, and an audit log of who decided what, is the next step before real students use HokieHub.
