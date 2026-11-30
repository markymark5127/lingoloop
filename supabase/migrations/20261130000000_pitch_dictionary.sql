-- Japanese pitch accent dictionary (Tokyo standard), imported from Kanjium's accents.txt
-- (CC BY-SA 4.0) by `npm run pitch:import`. Used to annotate video captions with per-word pitch
-- accent, and to show/voice the accent of a tapped word.
--
-- `reading` is the kana reading (the word itself for kana-only words). `accents` is the downstep
-- mora position(s), most common first: 0 = heiban, 1 = atamadaka, …
create table if not exists public.pitch_accents (
  word text not null,
  reading text not null,
  accents smallint[] not null check (cardinality(accents) > 0),
  primary key (word, reading)
);
create index if not exists pitch_accents_reading_idx on public.pitch_accents (reading);

alter table public.pitch_accents enable row level security;
-- Public reference data, like vocabulary_items. Writes go through the service role only.
create policy "pitch read" on public.pitch_accents for select to authenticated using (true);
