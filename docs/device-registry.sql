-- Реєстр пристроїв: без окремої таблиці, з подій app_open. Лише читання, запускати в Supabase SQL Editor.
select metadata->>'installId' as install_id,
       (array_agg(user_id order by created_at desc))[1] as account,
       (array_agg(metadata->>'surface' order by created_at desc))[1] as surface,
       (array_agg(metadata->>'os' order by created_at desc))[1] as os,
       (array_agg(metadata->>'version' order by created_at desc))[1] as version,
       min(created_at) as first_seen, max(created_at) as last_seen
from analytics_events
where event_name = 'app_open' and metadata ? 'installId'
group by 1 order by last_seen desc;

-- Збої за тиждень.
select created_at, metadata->>'kind' as kind, metadata->>'gameId' as game, metadata->>'screen' as screen, metadata->>'message' as message
from analytics_events
where event_name = 'error' and created_at > now() - interval '7 days'
order by created_at desc limit 200;
