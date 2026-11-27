-- Four kinds of listing share one base row (owner, title, price, status, search) and keep
-- what is particular to them in a details table. One feed and one search span all four.
create table listings (
    id            uuid primary key,
    owner_id      uuid not null references members (id) on delete cascade,
    kind          text not null check (kind in ('SUBLET', 'TICKET', 'RIDE', 'ITEM')),
    title         text not null check (char_length(title) between 3 and 90),
    body          text not null default '' check (char_length(body) <= 4000),
    price_cents   integer not null check (price_cents between 0 and 1000000),
    status        text not null default 'OPEN' check (status in ('OPEN', 'PENDING', 'CLOSED')),
    -- words from the details table (area, destination, game, category) so search finds them;
    -- v1 missed the category and 'bike' found no bikes
    search_words  text not null default '',
    search        tsvector generated always as (
                      setweight(to_tsvector('english', title), 'A') ||
                      setweight(to_tsvector('english', search_words), 'B') ||
                      setweight(to_tsvector('english', body), 'C')) stored,
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now()
);

create index listings_feed on listings (status, created_at desc);
create index listings_kind_feed on listings (kind, status, created_at desc);
create index listings_owner on listings (owner_id, created_at desc);
create index listings_search on listings using gin (search);

create table sublet_details (
    listing_id  uuid primary key references listings (id) on delete cascade,
    area        text not null check (char_length(area) between 2 and 60),
    starts_on   date not null,
    ends_on     date not null,
    bedrooms    smallint not null check (bedrooms between 1 and 6),
    furnished   boolean not null,
    check (ends_on > starts_on)
);

create table ticket_details (
    listing_id        uuid primary key references listings (id) on delete cascade,
    sport             text not null check (sport in ('FOOTBALL', 'MENS_BASKETBALL', 'WOMENS_BASKETBALL')),
    opponent          text not null check (char_length(opponent) between 2 and 60),
    game_on           date not null,
    face_value_cents  integer not null check (face_value_cents between 0 and 100000)
);

create table ride_details (
    listing_id   uuid primary key references listings (id) on delete cascade,
    role         text not null check (role in ('OFFERING', 'LOOKING')),
    origin       text not null check (char_length(origin) between 2 and 60),
    destination  text not null check (char_length(destination) between 2 and 60),
    departs_at   timestamptz not null,
    seats        smallint not null check (seats between 1 and 7),
    check (lower(origin) <> lower(destination))
);

create table item_details (
    listing_id  uuid primary key references listings (id) on delete cascade,
    category    text not null check (category in ('TEXTBOOKS', 'FURNITURE', 'ELECTRONICS', 'KITCHEN', 'CLOTHING', 'BIKES', 'GAME_DAY', 'SERVICES', 'OTHER')),
    condition   text not null check (condition in ('NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'NOT_APPLICABLE'))
);

-- VT bans selling a student ticket above face value. The service refuses it with a clear
-- message; this trigger makes it impossible even for a path that skips the service.
create function ticket_price_within_face_value() returns trigger language plpgsql as $$
begin
    if exists (
        select 1 from listings l join ticket_details t on t.listing_id = l.id
        where l.id = new.listing_id and l.price_cents > t.face_value_cents
    ) then
        raise exception 'ticket price above face value' using errcode = 'check_violation';
    end if;
    return null;
end $$;

create constraint trigger ticket_details_face_value
    after insert or update on ticket_details deferrable initially deferred
    for each row execute function ticket_price_within_face_value();

create function listing_ticket_price_within_face_value() returns trigger language plpgsql as $$
begin
    if new.kind = 'TICKET' and exists (
        select 1 from ticket_details t where t.listing_id = new.id and new.price_cents > t.face_value_cents
    ) then
        raise exception 'ticket price above face value' using errcode = 'check_violation';
    end if;
    return null;
end $$;

create constraint trigger listings_ticket_face_value
    after update of price_cents on listings deferrable initially deferred
    for each row execute function listing_ticket_price_within_face_value();
