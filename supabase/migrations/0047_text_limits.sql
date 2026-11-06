-- Bounded free text (SEC-10). The app limits a bio to 1000 characters; this is
-- the backstop. NOT VALID: it checks every new or changed row but does not scan
-- or reject rows that already exist, so a long legacy bio stays readable and
-- the migration cannot fail on data. Run
--   alter table <t> validate constraint <name>;
-- by hand once `select max(char_length(bio)) from <t>` is under 1000.
-- (players has no bio column.)

alter table public.teams
  add constraint teams_bio_length check (char_length(bio) <= 1000) not valid;

alter table public.managers
  add constraint managers_bio_length check (char_length(bio) <= 1000) not valid;
