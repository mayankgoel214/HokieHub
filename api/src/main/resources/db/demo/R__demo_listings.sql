-- Demo data, loaded only with the 'demo' profile, never in production.
-- Invented people with clearly-labelled names, so nobody mistakes them for real students.
-- Dates are relative to the day it loads, so the demo never shows a ride that already left.
-- Repeatable (R__), not a numbered migration: it runs after every numbered one, so new schema
-- migrations are never blocked by it, and "on conflict do nothing" makes re-running it harmless.
-- (It was V1000 once, which made Flyway refuse V3 on any database that had the demo loaded.)
insert into members (id, email, display_name) values
  ('00000000-0000-4000-8000-00000000d001', 'hokiehub.demo.jordan@vt.edu', 'Jordan (demo)'),
  ('00000000-0000-4000-8000-00000000d002', 'hokiehub.demo.priya@vt.edu',  'Priya (demo)'),
  ('00000000-0000-4000-8000-00000000d003', 'hokiehub.demo.marcus@vt.edu', 'Marcus (demo)'),
  ('00000000-0000-4000-8000-00000000d004', 'hokiehub.demo.elena@vt.edu',  'Elena (demo)')
on conflict do nothing;

insert into listings (id, owner_id, kind, title, body, price_cents, search_words, created_at, updated_at) values
  ('00000000-0000-4000-8000-0000000a0001', '00000000-0000-4000-8000-00000000d001', 'SUBLET', 'Spring sublet at The Edge, 1 of 4',
   'Own bedroom and bathroom, three quiet roommates (two grads). Bus stop out front. Utilities about $60 a month on top.', 65000,
   'sublet sublease lease room apartment housing The Edge furnished', now() - interval '3 hours', now() - interval '3 hours'),
  ('00000000-0000-4000-8000-0000000a0002', '00000000-0000-4000-8000-00000000d002', 'RIDE', 'Driving home to NoVA for winter break',
   'Leaving from the Squires lot. Room for a suitcase each. Can drop off anywhere near Tysons or Vienna Metro.', 2000,
   'ride rides carpool trip Blacksburg Tysons, NoVA', now() - interval '40 minutes', now() - interval '40 minutes'),
  ('00000000-0000-4000-8000-0000000a0003', '00000000-0000-4000-8000-00000000d003', 'TICKET', 'Student ticket, men''s basketball vs Duke',
   'Can''t make it, family thing. Transfer through HokieSports as soon as you message.', 1500,
   'ticket tickets game basketball mens cassell Duke', now() - interval '1 day', now() - interval '1 day'),
  ('00000000-0000-4000-8000-0000000a0004', '00000000-0000-4000-8000-00000000d004', 'ITEM', 'Mini fridge, 3.1 cu ft',
   'Used one year in Pritchard. Clean, works perfectly, freezer box included.', 4000,
   'kitchen fridge microwave appliance dorm', now() - interval '5 hours', now() - interval '5 hours'),
  ('00000000-0000-4000-8000-0000000a0005', '00000000-0000-4000-8000-00000000d002', 'ITEM', 'Calc 2 (MATH 1226) tutoring',
   'Got an A, TA''d for the emporium. Evenings at Newman Library or on Zoom.', 2500,
   'service tutoring tutor help lessons', now() - interval '2 days', now() - interval '2 days'),
  ('00000000-0000-4000-8000-0000000a0006', '00000000-0000-4000-8000-00000000d001', 'RIDE', 'Looking for a ride to Roanoke airport',
   'Early flight. Happy to split gas and buy coffee.', 1500,
   'ride rides carpool trip Blacksburg Roanoke airport (ROA)', now() - interval '20 minutes', now() - interval '20 minutes'),
  ('00000000-0000-4000-8000-0000000a0007', '00000000-0000-4000-8000-00000000d003', 'SUBLET', 'Summer sublet near downtown, whole 2BR',
   'Both rooms, furnished, five minutes walk to Main Street. Great for summer research.', 90000,
   'sublet sublease lease room apartment housing Downtown Blacksburg furnished', now() - interval '6 hours', now() - interval '6 hours'),
  ('00000000-0000-4000-8000-0000000a0008', '00000000-0000-4000-8000-00000000d004', 'ITEM', 'Trek FX 2 hybrid bike',
   'Medium frame, new tires in September, lock included. Handles the hills to Prices Fork fine.', 22000,
   'bike bicycle scooter', now() - interval '9 hours', now() - interval '9 hours')
on conflict do nothing;

insert into sublet_details values
  ('00000000-0000-4000-8000-0000000a0001', 'The Edge', current_date + 45, current_date + 165, 1, true),
  ('00000000-0000-4000-8000-0000000a0007', 'Downtown Blacksburg', current_date + 180, current_date + 250, 2, true)
on conflict do nothing;
insert into ride_details values
  ('00000000-0000-4000-8000-0000000a0002', 'OFFERING', 'Blacksburg', 'Tysons, NoVA', date_trunc('day', now()) + interval '2 days 19 hours', 3),
  ('00000000-0000-4000-8000-0000000a0006', 'LOOKING', 'Blacksburg', 'Roanoke airport (ROA)', date_trunc('day', now()) + interval '9 days 10 hours', 1)
on conflict do nothing;
insert into ticket_details values
  ('00000000-0000-4000-8000-0000000a0003', 'MENS_BASKETBALL', 'Duke', current_date + 12, 1500)
on conflict do nothing;
insert into item_details values
  ('00000000-0000-4000-8000-0000000a0004', 'KITCHEN', 'GOOD'),
  ('00000000-0000-4000-8000-0000000a0005', 'SERVICES', 'NOT_APPLICABLE'),
  ('00000000-0000-4000-8000-0000000a0008', 'BIKES', 'GOOD')
on conflict do nothing;
