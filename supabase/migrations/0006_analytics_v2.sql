-- Ніч 3 / задача 3: аналітика v2. Нічого не застосовано: файл лише описує зміну.
-- Таблиця analytics_events з 0001 лишається; тут — поля, індекси й правила доступу.

-- Події без дитини (app_open, sign_in…) мають child_profile_id = NULL.
ALTER TABLE analytics_events ALTER COLUMN child_profile_id DROP NOT NULL;

-- Id події створює пристрій: повторна відправка пакета не дає дубля (upsert з ignoreDuplicates).
-- Колонка id вже є (uuid, PRIMARY KEY); значення з клієнта приймаються як є.

-- Лише імена подій з контракту (src/analytics/events.ts).
ALTER TABLE analytics_events DROP CONSTRAINT IF EXISTS analytics_events_name_chk;
ALTER TABLE analytics_events ADD CONSTRAINT analytics_events_name_chk CHECK (event_name IN (
  'app_open','sign_up_start','sign_up_done','email_confirmed','password_reset','sign_in','sign_out',
  'child_select','session_start','session_end','game_start','task_answer','hint_used','game_finish',
  'game_abandon','level_up','skill_mastered','topic_open','explain_view','error','perf'
));

-- Розмір metadata обмежений: стек помилок і так обрізаний у клієнті.
ALTER TABLE analytics_events DROP CONSTRAINT IF EXISTS analytics_events_size_chk;
ALTER TABLE analytics_events ADD CONSTRAINT analytics_events_size_chk CHECK (pg_column_size(metadata) < 8192);

CREATE INDEX IF NOT EXISTS idx_analytics_events_name_created
  ON analytics_events(event_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_child_created
  ON analytics_events(child_profile_id, created_at DESC);

-- Правила доступу: пише й читає лише власник (user_id = auth.uid()).
-- Подію не можна змінити після запису, тому політику UPDATE з 0001 прибираємо.
DROP POLICY IF EXISTS "Users can update own events" ON analytics_events;

DROP POLICY IF EXISTS "Users can insert own events" ON analytics_events;
CREATE POLICY "Users can insert own events"
  ON analytics_events FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can read own events" ON analytics_events;
CREATE POLICY "Users can read own events"
  ON analytics_events FOR SELECT
  USING (auth.uid() = user_id);

-- Роль для звітів (читання всього) НЕ створена. Коли знадобиться, Тарас створює її вручну:
--   CREATE ROLE analytics_reader NOLOGIN;
--   GRANT SELECT ON analytics_events TO analytics_reader;
--   CREATE POLICY "Reports read all" ON analytics_events FOR SELECT TO analytics_reader USING (true);
-- У даних немає імен дітей і пошти: лише випадковий id дитини і id батьківського акаунта.
