with ranked_reports as (
  select
    id,
    row_number() over (
      partition by user_id, note_id, report_type
      order by created_at desc, id desc
    ) as row_number
  from public.ai_reports
)
delete from public.ai_reports
using ranked_reports
where public.ai_reports.id = ranked_reports.id
  and ranked_reports.row_number > 1;

create unique index if not exists ai_reports_user_note_type_unique_idx
on public.ai_reports(user_id, note_id, report_type);
