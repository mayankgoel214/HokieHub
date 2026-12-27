-- How often something that costs money was used today (drafting from a photo, decision 17). Kept
-- here and not in Redis: on small hosting Redis lives inside the API's machine and forgets every
-- time that machine restarts or sleeps, which would hand out a fresh allowance each time.
create table spend_counts (
    day     date not null,
    bucket  text not null,
    who     text not null,
    used    int not null check (used > 0),
    primary key (day, bucket, who)
);
