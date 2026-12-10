-- FloodSense: demo shelters, demo requests and demo people, so you do not have to add them by hand.
-- Run in Supabase: SQL Editor > New query > paste all > Run. Safe to run again (it skips rows that exist).
-- Run it AFTER the Railway API has started once with this version (the API creates the tables).
-- Every row is marked "Demo data" / id starts with "demo-" so you can remove them all with the last block of this file.

set search_path to ops, public;   -- FloodSense tables live in the private schema "ops"

-- 1) 54 shelters across Pakistan (verified, so they show to everyone and the "nearest 3" finds them)
insert into shelters (id, name, lat, lon, capacity, occupancy, food_ok, water_ok, medical, women_children, accessible, livestock, condition, verified, verified_by, verified_at, contact, token, note, updated_at)
select v.id, v.name, v.lat, v.lon, v.capacity, v.occupancy, v.food_ok, v.water_ok, v.medical, v.women_children, v.accessible, v.livestock, v.condition, v.verified, v.verified_by,
       to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"+00:00"'), v.contact, replace(gen_random_uuid()::text, '-', ''), v.note,
       to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"+00:00"')
from (values
  ('demo-01a','Government High School - Karachi',24.87270,67.01110,300,15,1,1,0,1,1,0,'open',1,'seed','0300-55000173','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-01b','Community Hall - Karachi',24.84970,67.01510,253,50,1,1,0,0,1,0,'open',1,'seed','0300-55001246','Demo data. Large hall on higher ground.'),
  ('demo-01c','District Relief Camp - Karachi',24.87870,66.98910,556,222,1,1,1,1,1,1,'open',1,'seed','0300-55002319','Demo data. Tents, medical tent and livestock area.'),
  ('demo-02a','Government High School - Hyderabad',25.40800,68.36780,337,67,1,1,0,1,1,0,'open',1,'seed','0300-55010482','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-02b','Community Hall - Hyderabad',25.38500,68.37180,290,116,1,1,0,0,1,0,'open',1,'seed','0300-55011555','Demo data. Large hall on higher ground.'),
  ('demo-03a','Government High School - Thatta',24.75810,67.93360,374,149,1,1,0,1,1,0,'open',1,'seed','0300-55020628','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-03b','Community Hall - Thatta',24.73510,67.93760,327,32,1,1,0,0,1,0,'open',1,'seed','0300-55021791','Demo data. Large hall on higher ground.'),
  ('demo-04a','Government High School - Dadu',26.74390,67.78500,411,41,1,1,0,1,1,0,'open',1,'seed','0300-55030864','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-04b','Community Hall - Dadu',26.72090,67.78900,214,128,1,1,0,0,1,0,'open',1,'seed','0300-55031937','Demo data. Large hall on higher ground.'),
  ('demo-05a','Government High School - Larkana',27.57090,68.22240,448,268,1,1,0,1,1,0,'open',1,'seed','0300-55040000','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-05b','Community Hall - Larkana',27.54790,68.22640,251,12,1,1,0,0,1,0,'open',1,'seed','0300-55041173','Demo data. Large hall on higher ground.'),
  ('demo-05c','District Relief Camp - Larkana',27.57690,68.20040,554,110,1,1,1,1,1,1,'open',1,'seed','0300-55042246','Demo data. Tents, medical tent and livestock area.'),
  ('demo-06a','Government High School - Sukkur',27.71720,68.86740,335,16,1,1,0,1,1,0,'open',1,'seed','0300-55050319','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-06b','Community Hall - Sukkur',27.69420,68.87140,288,57,1,1,0,0,1,0,'open',1,'seed','0300-55051482','Demo data. Large hall on higher ground.'),
  ('demo-07a','Government High School - Jacobabad',28.28890,68.46140,372,74,1,1,0,1,1,0,'open',1,'seed','0300-55060555','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-07b','Community Hall - Jacobabad',28.26590,68.46540,325,130,1,1,0,0,1,0,'open',1,'seed','0300-55061628','Demo data. Large hall on higher ground.'),
  ('demo-08a','Government High School - Multan',30.16950,71.53490,409,163,1,1,0,1,1,0,'open',1,'seed','0300-55070791','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-08b','Community Hall - Multan',30.14650,71.53890,212,21,1,1,0,0,1,0,'open',1,'seed','0300-55071864','Demo data. Large hall on higher ground.'),
  ('demo-09a','Government High School - Muzaffargarh',30.08240,71.20330,446,44,1,1,0,1,1,0,'open',1,'seed','0300-55080937','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-09b','Community Hall - Muzaffargarh',30.05940,71.20730,249,149,1,1,0,0,1,0,'open',1,'seed','0300-55081000','Demo data. Large hall on higher ground.'),
  ('demo-09c','District Relief Camp - Muzaffargarh',30.08840,71.18130,552,27,1,1,1,1,1,1,'open',1,'seed','0300-55082173','Demo data. Tents, medical tent and livestock area.'),
  ('demo-10a','Government High School - Dera Ghazi Khan',30.06810,70.65030,333,199,1,1,0,1,1,0,'open',1,'seed','0300-55090246','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-10b','Community Hall - Dera Ghazi Khan',30.04510,70.65430,286,14,1,1,0,0,1,0,'open',1,'seed','0300-55091319','Demo data. Large hall on higher ground.'),
  ('demo-11a','Government High School - Rajanpur',29.11640,70.34010,370,18,1,1,0,1,1,0,'open',1,'seed','0300-55100482','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-11b','Community Hall - Rajanpur',29.09340,70.34410,323,64,1,1,0,0,1,0,'open',1,'seed','0300-55101555','Demo data. Large hall on higher ground.'),
  ('demo-12a','Government High School - Bahawalpur',29.40760,71.69360,407,81,1,1,0,1,1,0,'open',1,'seed','0300-55110628','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-12b','Community Hall - Bahawalpur',29.38460,71.69760,210,84,1,1,0,0,1,0,'open',1,'seed','0300-55111791','Demo data. Large hall on higher ground.'),
  ('demo-13a','Government High School - Burewala',30.17870,72.66000,444,177,1,1,0,1,1,0,'open',1,'seed','0300-55120864','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-13b','Community Hall - Burewala',30.15570,72.66400,247,24,1,1,0,0,1,0,'open',1,'seed','0300-55121937','Demo data. Large hall on higher ground.'),
  ('demo-13c','District Relief Camp - Burewala',30.18470,72.63800,550,330,1,1,1,1,1,1,'open',1,'seed','0300-55122000','Demo data. Tents, medical tent and livestock area.'),
  ('demo-14a','Government High School - Faisalabad',31.46240,73.14500,331,33,1,1,0,1,1,0,'open',1,'seed','0300-55130173','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-14b','Community Hall - Faisalabad',31.43940,73.14900,284,170,1,1,0,0,1,0,'open',1,'seed','0300-55131246','Demo data. Large hall on higher ground.'),
  ('demo-15a','Government High School - Lahore',31.53240,74.36870,368,220,1,1,0,1,1,0,'open',1,'seed','0300-55140319','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-15b','Community Hall - Lahore',31.50940,74.37270,321,16,1,1,0,0,1,0,'open',1,'seed','0300-55141482','Demo data. Large hall on higher ground.'),
  ('demo-16a','Government High School - Gujranwala',32.19970,74.20450,405,20,1,1,0,1,1,0,'open',1,'seed','0300-55150555','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-16b','Community Hall - Gujranwala',32.17670,74.20850,208,41,1,1,0,0,1,0,'open',1,'seed','0300-55151628','Demo data. Large hall on higher ground.'),
  ('demo-17a','Government High School - Sialkot',32.50650,74.53290,442,88,1,1,0,1,1,0,'open',1,'seed','0300-55160791','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-17b','Community Hall - Sialkot',32.48350,74.53690,245,98,1,1,0,0,1,0,'open',1,'seed','0300-55161864','Demo data. Large hall on higher ground.'),
  ('demo-17c','District Relief Camp - Sialkot',32.51250,74.51090,548,54,1,1,1,1,1,1,'open',1,'seed','0300-55162937','Demo data. Tents, medical tent and livestock area.'),
  ('demo-18a','Government High School - Islamabad',33.69640,73.05790,329,131,1,1,0,1,1,0,'open',1,'seed','0300-55170000','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-18b','Community Hall - Islamabad',33.67340,73.06190,282,28,1,1,0,0,1,0,'open',1,'seed','0300-55171173','Demo data. Large hall on higher ground.'),
  ('demo-19a','Government High School - Rawalpindi',33.57710,73.02690,366,36,1,1,0,1,1,0,'open',1,'seed','0300-55180246','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-19b','Community Hall - Rawalpindi',33.55410,73.03090,319,191,1,1,0,0,1,0,'open',1,'seed','0300-55181319','Demo data. Large hall on higher ground.'),
  ('demo-20a','Government High School - Peshawar',34.02710,71.53490,403,241,1,1,0,1,1,0,'open',1,'seed','0300-55190482','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-20b','Community Hall - Peshawar',34.00410,71.53890,206,10,1,1,0,0,1,0,'open',1,'seed','0300-55191555','Demo data. Large hall on higher ground.'),
  ('demo-21a','Government High School - Nowshera',34.02730,71.98470,440,22,1,1,0,1,1,0,'open',1,'seed','0300-55200628','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-21b','Community Hall - Nowshera',34.00430,71.98870,243,48,1,1,0,0,1,0,'open',1,'seed','0300-55201791','Demo data. Large hall on higher ground.'),
  ('demo-21c','District Relief Camp - Nowshera',34.03330,71.96270,546,218,1,1,1,1,1,1,'open',1,'seed','0300-55202864','Demo data. Tents, medical tent and livestock area.'),
  ('demo-22a','Government High School - Swat (Mingora)',34.78370,72.37000,327,65,1,1,0,1,1,0,'open',1,'seed','0300-55210937','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-22b','Community Hall - Swat (Mingora)',34.76070,72.37400,280,112,1,1,0,0,1,0,'open',1,'seed','0300-55211000','Demo data. Large hall on higher ground.'),
  ('demo-23a','Government High School - Gilgit',35.93280,74.31800,364,145,1,1,0,1,1,0,'open',1,'seed','0300-55220173','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-23b','Community Hall - Gilgit',35.90980,74.32200,317,31,1,1,0,0,1,0,'open',1,'seed','0300-55221246','Demo data. Large hall on higher ground.'),
  ('demo-24a','Government High School - Quetta',30.19180,66.98500,401,40,1,1,0,1,1,0,'open',1,'seed','0300-55230319','Demo data. Classrooms and a hall; water tank; kitchen.'),
  ('demo-24b','Community Hall - Quetta',30.16880,66.98900,204,122,1,1,0,0,1,0,'open',1,'seed','0300-55231482','Demo data. Large hall on higher ground.')
) as v(id, name, lat, lon, capacity, occupancy, food_ok, water_ok, medical, women_children, accessible, livestock, condition, verified, verified_by, contact, note)
on conflict (id) do nothing;

-- 2) demo place requests (they show in Shelters > Place requests for officers and admins)
insert into shelter_requests (id, shelter_id, name, phone, email, people, needs, note, status, places, created_at)
select r.id, r.shelter_id, r.name, r.phone, r.email, r.people, r.needs, r.note, 'pending', 0, to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"+00:00"')
from (values
  ('demo-r1', 'demo-06a', 'Ahmed Khan',  '0300-1112233', null::text, 5, 'children', 'Demo request: family of five from the river bank.'),
  ('demo-r2', 'demo-06b', 'Fatima Bibi', '0311-4445566', null::text, 3, 'elderly',  'Demo request: needs medicines.'),
  ('demo-r3', 'demo-05a', 'Imran Ali',   '0322-7778899', null::text, 8, null,       'Demo request: two families together.')
) as r(id, shelter_id, name, phone, email, people, needs, note)
where exists (select 1 from shelters s where s.id = r.shelter_id)
on conflict (id) do nothing;

-- 3) demo people for Admin control > Users (they cannot sign in; change their role to try the role screen)
insert into users (id, name, email, role, city_id, lang, volunteer_verified, active, alerts_on, created_at)
select u.id, u.name, u.email, u.role, u.city_id, 'en', u.vv, 1, 1, to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"+00:00"')
from (values
  ('demo-u1', 'Demo Citizen One',   'demo.citizen1@example.com',   'citizen',   'sukkur', 0),
  ('demo-u2', 'Demo Citizen Two',   'demo.citizen2@example.com',   'citizen',   'multan', 0),
  ('demo-u3', 'Demo Volunteer',     'demo.volunteer@example.com',  'volunteer', 'sukkur', 1),
  ('demo-u4', 'Demo Field Officer', 'demo.officer@example.com',    'officer',   'lahore', 0)
) as u(id, name, email, role, city_id, vv)
on conflict (id) do nothing;

-- 4) demo homes for Home-Watch (two are marked evacuated so volunteers have something to patrol)
insert into homes (id, owner_id, label, area, lat, lon, evacuated, created_at)
select h.id, h.owner_id, h.label, h.area, h.lat, h.lon, h.evacuated, to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"+00:00"')
from (values
  ('demo-h1', 'demo-u1', 'House 12, Shikarpur Road',  'Sukkur',  27.7110, 68.8630, 1),
  ('demo-h2', 'demo-u1', 'Shop and house, Old bazaar', 'Sukkur',  27.7035, 68.8580, 1),
  ('demo-h3', 'demo-u2', 'Flat 4, Barrage Colony',     'Sukkur',  27.6890, 68.8400, 0),
  ('demo-h4', 'demo-u2', 'House near canal',           'Multan',  30.1620, 71.5300, 0)
) as h(id, owner_id, label, area, lat, lon, evacuated)
on conflict (id) do nothing;

-- 5) REMOVE all demo data again (run this block by itself when you are done):
-- delete from patrol_checkins where home_id like 'demo-%';
-- delete from homes where id like 'demo-%';
-- delete from shelter_requests where id like 'demo-%' or shelter_id like 'demo-%';
-- delete from shelters where id like 'demo-%';
-- delete from users where id like 'demo-%';
