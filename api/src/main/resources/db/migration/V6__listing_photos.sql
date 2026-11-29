-- Listing photos (decision 16). The image itself lives in S3-compatible storage under object_key;
-- this row says which listing it belongs to, in what order, and how big it is (so pages can
-- reserve the space before it loads).
create table listing_photos (
    id          uuid primary key,
    listing_id  uuid not null references listings (id) on delete cascade,
    position    int not null check (position >= 0),
    object_key  text not null unique,
    width       int not null check (width > 0),
    height      int not null check (height > 0),
    created_at  timestamptz not null default now()
);

create index listing_photos_in_order on listing_photos (listing_id, position);
