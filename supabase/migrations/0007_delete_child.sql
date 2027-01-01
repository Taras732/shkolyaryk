-- Ніч 9 / задача 2: видалити дитину так, щоб у базі про неї не лишилось нічого.
-- ⚠️ Нічого не застосовано: файл лише описує зміну. Застосовувати — лише зі згоди Тараса, після копії бази.
-- Порядок викладення: спершу ця міграція, потім застосунок. Старий застосунок із нею працює, але якщо
-- в його черзі є подія видаленої дитини, черга аналітики стоїть, поки застосунок не оновиться.
--
-- progress, attempts, skill_mastery, daily_plans (+ items) зникають разом із profiles: там є каскад.
-- analytics_events.child_profile_id — просто текст, каскаду немає, тому ці рядки стираємо самі.

-- ── Чи це дитина того, хто питає ──
-- FOR KEY SHARE тримає рядок дитини, поки подія не записана. Тому подія, яка пишеться в ту саму мить,
-- коли дитину видаляють, або встигає до видалення (і стирається), або відхиляється. Третього немає.
-- Про чужу дитину й про неіснуючу відповідь однакова: false.
create or replace function public.is_own_child(child text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles p
   where p.parent_id = auth.uid() and p.id::text = child
     for key share;
  return found;
end;
$$;

revoke all on function public.is_own_child(text) from public, anon;
grant execute on function public.is_own_child(text) to authenticated;

-- ── Видалити свою дитину ──
-- Повторний виклик, невідомий id і чужа дитина виглядають однаково: нічого не сталось, помилки немає.
create or replace function public.delete_child(child uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- дочекатися подій, які пишуться просто зараз, і не пускати нових
  perform 1 from public.profiles p where p.id = child and p.parent_id = uid for update;

  -- події лише цього акаунта; child_select тримає id ще й у metadata.
  -- Стираємо й тоді, коли профілю вже немає: його могли видалити раніше, ще без цієї функції.
  delete from public.analytics_events e
   where e.user_id = uid
     and (e.child_profile_id = child::text or e.metadata->>'childId' = child::text);

  delete from public.profiles p where p.id = child and p.parent_id = uid;
end;
$$;

revoke all on function public.delete_child(uuid) from public, anon;
grant execute on function public.delete_child(uuid) to authenticated;

-- ── Подія, що прийшла після видалення, не зберігається ──
-- Події без дитини (app_open, sign_in…) пишуться, як і раніше.
drop policy if exists "Users can insert own events" on public.analytics_events;
create policy "Users can insert own events"
  on public.analytics_events for insert
  with check (
    auth.uid() = user_id
    and (child_profile_id is null or public.is_own_child(child_profile_id))
    and (metadata->>'childId' is null or public.is_own_child(metadata->>'childId'))
  );

-- Як повернути назад:
--   drop policy "Users can insert own events" on public.analytics_events;
--   create policy "Users can insert own events" on public.analytics_events for insert with check (auth.uid() = user_id);
--   drop function public.delete_child(uuid);
--   drop function public.is_own_child(text);
