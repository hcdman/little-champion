-- Optional private evidence files for quest completion and school records.
alter table public.quest_submissions add column evidence_path text;
alter table public.school_records add column evidence_path text;
