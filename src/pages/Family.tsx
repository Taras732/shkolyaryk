import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore, type ChildProfile } from '@/stores/useProfileStore';
import ParentalGate from '@/components/ParentalGate';
import { gamesForClass, getGame, profileClass } from '@/games/registry';
import { CLASS_LEVELS, CLASS_META, type ClassLevel } from '@/games/types';
import { smartPlanFor } from '@/school/plan-resolve';
import { MAX_STEPS, defaultPlan, loadPlan, moveStep, savePlan, type FamilyPlan } from '@/school/family-plan';
import { readLog, weekSummary } from '@/school/game-log';
import { loadStats } from '@/games/times-tables/storage';
import { TABLES, isKnown as factKnown, weakFacts } from '@/games/times-tables/core';
import { loadDict } from '@/games/english-words/storage';
import { counts as wordCounts } from '@/games/english-words/core';
import { LETTERS } from '@/games/uk-letters/letters';
import { isKnown as letterKnown, type LetterProgress } from '@/games/uk-letters/core';
import { HOMEWORK_API, loadFamilyCode, saveFamilyCode } from '@/school/homework';
import { readSyncStatus } from '@/school/family-sync';
import { fetchTodayReport, linkTelegram } from '@/school/report-sync';
import { runFamilySync } from '@/school/family-sync-run';
import { loadReading } from '@/games/uk-reading';
import { readingSummary } from '@/games/uk-reading/core';
import { claimGoal, goalProgress, loadRewards, saveRewards, setGoal, streak, type Rewards } from '@/school/rewards';

const DOW = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function loadLetters(id: string): LetterProgress {
  try {
    return JSON.parse(localStorage.getItem(`shk.ukl.v1.${id}`) ?? '{}');
  } catch {
    return {};
  }
}

const small = { fontSize: 12.5, fontWeight: 700, color: 'var(--c-mut)' } as const;
const h = { fontWeight: 900, fontSize: 12, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--c-mut)', margin: '14px 0 8px' } as const;

/** Тиждень однієї дитини: дні, ігри, де помилялась, що вже знає. */
function Week({ child }: { child: ChildProfile }) {
  const now = Date.now();
  const w = useMemo(() => weekSummary(readLog(child.id), now), [child.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const facts = loadStats(child.id);
  const knownFacts = Object.values(facts).filter(factKnown).length;
  const shaky = weakFacts(facts).slice(0, 6).map((k) => k.replace('x', '×'));
  const words = wordCounts(loadDict(child.id));
  const letters = loadLetters(child.id);
  const knownLetters = LETTERS.filter((l) => letterKnown(letters[l.ch])).length;
  const hard = w.byGame.filter((g) => g.mistakes > 0).slice(0, 3);
  const reading = readingSummary(loadReading(child.id), now - 7 * 24 * 60 * 60 * 1000);

  return (
    <>
      <div style={h}>Тиждень</div>
      <div style={{ display: 'flex', gap: 6, justifyContent: 'space-between' }}>
        {w.days.map((d) => (
          <div key={d.day} style={{ flex: 1, textAlign: 'center' }}>
            <div
              style={{
                height: 30,
                borderRadius: 8,
                background: d.games > 0 ? 'var(--c-green)' : 'var(--c-line)',
                color: '#fff',
                fontWeight: 900,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {d.games || ''}
            </div>
            <div style={{ ...small, fontSize: 11, marginTop: 3 }}>{DOW[new Date(d.day + 'T12:00').getDay()]}</div>
          </div>
        ))}
      </div>
      <div style={{ ...small, marginTop: 8 }}>
        Днів із заняттями: <b style={{ color: 'var(--c-ink)' }}>{w.activeDays} з 7</b> · ігор: <b style={{ color: 'var(--c-ink)' }}>{w.games}</b> · помилок: <b style={{ color: 'var(--c-ink)' }}>{w.mistakes}</b>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10, fontSize: 14, fontWeight: 700, color: 'var(--c-ink)' }}>
        {hard.length > 0 && (
          <div>
            🎯 Найважче цього тижня:{' '}
            {hard.map((g) => `${getGame(g.gameId)?.title ?? g.gameId} (помилок ${g.mistakes} за ${g.count})`).join(', ')}
          </div>
        )}
        {knownFacts > 0 || shaky.length > 0 ? (
          <div>
            ✖️ Таблиця множення: вивчено {knownFacts} з 36
            {shaky.length > 0 && <span style={{ color: 'var(--c-warn-ink)' }}> · плутає: {shaky.join(', ')}</span>}
          </div>
        ) : null}
        {words.learning + words.known > 0 && (
          <div>
            🔤 Англійська: знає {words.known} слів, вчить {words.learning}
          </div>
        )}
        {knownLetters > 0 && <div>🅰️ Букви: знає {knownLetters} з {LETTERS.length}</div>}
        {reading.texts > 0 && (
          <div>
            📗 Читання: текстів {reading.texts}, відповідей правильно {reading.correct} з {reading.total}
            {reading.avgWpm !== null && <span style={{ color: 'var(--c-mut)' }}> · швидкість ~{reading.avgWpm} слів/хв</span>}
          </div>
        )}
        {w.games === 0 && <div style={small}>Цього тижня занять ще не було.</div>}
      </div>
    </>
  );
}

/** План «Після школи» для дитини: які кроки, у якому порядку, яку таблицю. */
function PlanEditor({ child }: { child: ChildProfile }) {
  const cl = profileClass(child);
  const [plan, setPlan] = useState<FamilyPlan>(() => loadPlan(child.id, cl));
  const [adding, setAdding] = useState('');
  const available = gamesForClass(cl).filter((g) => !plan.steps.includes(g.id));
  const update = (p: FamilyPlan) => {
    setPlan(p);
    savePlan(child.id, p);
  };

  return (
    <>
      <div style={h}>Кроки «Після школи»</div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        {(['auto', 'manual'] as const).map((m) => (
          <button
            key={m}
            className={`g-btn ${plan.mode === m ? 'primary' : 'ghost'}`}
            style={{ padding: 8, fontSize: 13 }}
            onClick={() =>
              // у ручний режим переходимо з сьогоднішнього розумного плану — є від чого відштовхнутись
              update(m === 'manual' && plan.mode === 'auto' ? { ...plan, mode: m, steps: smartPlanFor(child).map((x) => x.gameId) } : { ...plan, mode: m })
            }
          >
            {m === 'auto' ? '🧠 Розумний' : '✋ Вручну'}
          </button>
        ))}
      </div>
      {plan.mode === 'auto' ? (
        <>
          <div style={{ ...small, marginBottom: 6 }}>Щодня сам обирає по кроку з кожного предмета: де найбільше помилок, що давно не повторювали, що «назріло».</div>
          {smartPlanFor(child).map((st, i) => (
            <div key={st.gameId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: i ? '1px solid var(--c-line)' : 'none' }}>
              <span style={{ fontSize: 20 }}>{getGame(st.gameId)?.icon}</span>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontWeight: 800, color: 'var(--c-ink)' }}>{getGame(st.gameId)?.title ?? st.gameId}</span>
                <span style={small}>💡 {st.reason}</span>
              </span>
            </div>
          ))}
        </>
      ) : (
        <>
      {plan.steps.map((id, i) => (
        <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: i ? '1px solid var(--c-line)' : 'none' }}>
          <span style={{ width: 20, ...small }}>{i + 1}</span>
          <span style={{ fontSize: 20 }}>{getGame(id)?.icon}</span>
          <span style={{ flex: 1, fontWeight: 800, color: 'var(--c-ink)' }}>{getGame(id)?.title ?? id}</span>
          <button className="g-iconbtn" style={{ width: 30, height: 30 }} aria-label="Вище" disabled={i === 0} onClick={() => update({ ...plan, steps: moveStep(plan.steps, i, -1) })}>
            ↑
          </button>
          <button className="g-iconbtn" style={{ width: 30, height: 30 }} aria-label="Нижче" disabled={i === plan.steps.length - 1} onClick={() => update({ ...plan, steps: moveStep(plan.steps, i, 1) })}>
            ↓
          </button>
          <button
            className="g-iconbtn"
            style={{ width: 30, height: 30 }}
            aria-label="Прибрати"
            disabled={plan.steps.length <= 1}
            onClick={() => update({ ...plan, steps: plan.steps.filter((s) => s !== id) })}
          >
            ✕
          </button>
        </div>
      ))}
      {plan.steps.length < MAX_STEPS && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <select value={adding} onChange={(e) => setAdding(e.target.value)} style={{ flex: 1, padding: 10, borderRadius: 'var(--c-r-sm)', border: '1.5px solid var(--c-line)', fontWeight: 700 }}>
            <option value="">+ додати крок…</option>
            {available.map((g) => (
              <option key={g.id} value={g.id}>
                {g.icon} {g.title}
              </option>
            ))}
          </select>
          <button
            className="g-btn primary"
            style={{ width: 'auto', padding: '10px 16px' }}
            disabled={!adding}
            onClick={() => {
              update({ ...plan, steps: [...plan.steps, adding] });
              setAdding('');
            }}
          >
            Додати
          </button>
        </div>
      )}

        </>
      )}

      {(plan.mode === 'auto' ? cl !== 'preschool' && cl !== 'grade1' : plan.steps.includes('times-tables')) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <span style={{ flex: 1, fontWeight: 700, color: 'var(--c-ink)', fontSize: 14 }}>✖️ Таблиця на цей тиждень</span>
          <select
            value={plan.ttTable ?? ''}
            onChange={(e) => update({ ...plan, ttTable: e.target.value ? Number(e.target.value) : null })}
            style={{ padding: 10, borderRadius: 'var(--c-r-sm)', border: '1.5px solid var(--c-line)', fontWeight: 800 }}
          >
            <option value="">Сама обере</option>
            {TABLES.map((n) => (
              <option key={n} value={n}>
                ×{n}
              </option>
            ))}
          </select>
        </div>
      )}

      <button className="g-btn ghost" style={{ marginTop: 12, fontSize: 13, padding: 10 }} onClick={() => update(defaultPlan(cl))}>
        Повернути типовий план класу
      </button>
    </>
  );
}

/** Нагорода, яку ставлять батьки: «N днів «Після школи» — …». Дні не обов'язково поспіль. */
function RewardEditor({ child }: { child: ChildProfile }) {
  const [r, setR] = useState<Rewards>(() => loadRewards(child.id));
  const [text, setText] = useState(r.goal?.text ?? '');
  const [days, setDays] = useState(r.goal?.days ?? 5);
  const p = goalProgress(r);
  const update = (next: Rewards) => {
    setR(next);
    saveRewards(child.id, next);
  };
  const fire = streak(r, Date.now());

  return (
    <>
      <div style={h}>Нагорода</div>
      <div style={{ ...small, marginBottom: 8 }}>
        Наліпок: <b style={{ color: 'var(--c-ink)' }}>{r.stickers.length}</b> · серія: <b style={{ color: 'var(--c-ink)' }}>{fire}</b> · нагород видано: <b style={{ color: 'var(--c-ink)' }}>{r.claimed}</b>
      </div>
      {p && r.goal && (
        <div style={{ fontSize: 14, fontWeight: 800, color: p.reached ? 'var(--c-ok-ink)' : 'var(--c-ink)', marginBottom: 8 }}>
          {p.reached ? `🎉 Заслужено: ${r.goal.text}` : `🎁 ${r.goal.text}: ${p.done} з ${p.need} днів`}
          {p.reached && (
            <button className="g-btn primary" style={{ marginTop: 8 }} onClick={() => update(claimGoal(r, Date.now()))}>
              ✅ Нагороду видано — почати знову
            </button>
          )}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Напр.: кіно в суботу"
          style={{ flex: 1, minWidth: 0, padding: 10, borderRadius: 'var(--c-r-sm)', border: '1.5px solid var(--c-line)', fontWeight: 700 }}
        />
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ padding: 10, borderRadius: 'var(--c-r-sm)', border: '1.5px solid var(--c-line)', fontWeight: 800 }}>
          {[3, 5, 7, 10, 14].map((n) => (
            <option key={n} value={n}>
              {n} днів
            </option>
          ))}
        </select>
      </div>
      <button className="g-btn soft" style={{ marginTop: 8, padding: 10, fontSize: 14 }} onClick={() => update(setGoal(r, text, days, Date.now()))}>
        {r.goal ? 'Змінити нагороду (лічба почнеться з сьогодні)' : 'Поставити нагороду'}
      </button>
    </>
  );
}

/**
 * Звіт у Telegram і сімейний код ЦЬОГО пристрою. Код треба ввести на кожному
 * пристрої дитини один раз — без нього ігри не надсилають подій для звіту.
 */
/** Остання синхронізація: коли й чи вдалась — збій не має бути мовчазним. */
function SyncLine() {
  const st = readSyncStatus();
  if (!st) return <div style={{ ...small, marginTop: 4 }}>Синхронізації ще не було.</div>;
  const t = new Date(st.at).toLocaleString('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <div style={{ ...small, marginTop: 4, color: st.ok ? 'var(--c-mut)' : '#B42318', fontWeight: st.ok ? undefined : 800 }}>
      {st.ok ? `Остання синхронізація: ${t} ✓` : `Синхронізація не вдалась (${t}): ${st.error}`}
    </div>
  );
}

function ReportPanel() {
  const signedIn = useAuthStore((st) => !!st.session && !st.session.user?.is_anonymous);
  const [code, setCode] = useState(loadFamilyCode);
  const [draft, setDraft] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  if (!HOMEWORK_API) return null;
  const LINK_TEXT = {
    ok: "✅ Telegram під'єднано — пробний звіт уже в чаті.",
    no_start: 'Спершу напишіть боту /start у Telegram, потім натисніть ще раз.',
    no_token: 'Бот ще не налаштований на сервері.',
    telegram_off: 'Звіт у Telegram для вашої сім\'ї поки не ввімкнений.',
    error: 'Не вдалося. Спробуйте пізніше.',
  } as const;
  return (
    <div className="g-card" style={{ textAlign: 'left', marginBottom: 14 }}>
      <div style={{ ...h, marginTop: 0 }}>Вечірній звіт у Telegram</div>
      {!signedIn ? (
        <div style={small}>Увійдіть в акаунт, щоб прогрес дітей був спільним на всіх пристроях сім'ї. Кожна сім'я бачить лише своїх дітей.</div>
      ) : code ? (
        <>
          <div style={small}>✅ Цей пристрій у сім'ї: прогрес дітей спільний з іншими пристроями, події йдуть у вечірній звіт о 20:00.</div>
          <SyncLine />
          <button
            className="g-btn soft"
            style={{ marginTop: 10, padding: 10, fontSize: 14 }}
            onClick={async () => setPreview((await fetchTodayReport()) ?? 'Не вдалося отримати звіт.')}
          >
            Показати, що прийде сьогодні
          </button>
          {preview && (
            <div style={{ marginTop: 10, whiteSpace: 'pre-wrap', fontSize: 13.5, fontWeight: 600, color: 'var(--c-ink)', background: 'var(--c-primary-soft)', borderRadius: 'var(--c-r-sm)', padding: 12 }}>
              {/* у Telegram жирний — тут просто текст: без innerHTML, імена дітей не інтерпретуються як розмітка */}
              {preview.replace(/<\/?b>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')}
            </div>
          )}
          <button className="g-btn soft" style={{ marginTop: 8, padding: 10, fontSize: 14 }} onClick={async () => setLink(LINK_TEXT[await linkTelegram()])}>
            Під'єднати Telegram
          </button>
          {link && <div style={{ ...small, marginTop: 6, color: 'var(--c-ink)' }}>{link}</div>}
          <button className="g-btn ghost" style={{ marginTop: 8, padding: 8, fontSize: 12 }} onClick={() => { saveFamilyCode(''); setCode(''); }}>
            Забути код на цьому пристрої
          </button>
        </>
      ) : (
        <>
          <div style={{ ...small, marginBottom: 8 }}>
            Введіть сімейний код на цьому пристрої — тоді прогрес дітей стане спільним з іншими пристроями сім'ї, а ігри потраплять у вечірній звіт.
            На всіх пристроях входьте в той самий акаунт: діти з'являться самі.
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="password" inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1, minWidth: 0, padding: 10, borderRadius: 'var(--c-r-sm)', border: '1.5px solid var(--c-line)', fontSize: 18, textAlign: 'center' }} />
            <button className="g-btn primary" style={{ width: 'auto', padding: '10px 16px' }} disabled={!draft.trim()} onClick={() => { saveFamilyCode(draft.trim()); setCode(draft.trim()); setDraft(''); void runFamilySync(); }}>
              Зберегти
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** «Для батьків»: план і тиждень кожної дитини на одному екрані. За батьківським замком. */
export default function Family() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { profiles, activeProfile, loadProfiles, setProfileClass } = useProfileStore();
  const [unlocked, setUnlocked] = useState(false);
  // замок після правильної відповіді кличе і onSuccess, і onClose — назад ідемо лише тоді, коли закрили без відповіді
  const passed = useRef(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!activeProfile) loadProfiles(user?.id);
  }, [activeProfile, user, loadProfiles]);

  if (!unlocked) {
    return (
      <div className="g-screen">
        <ParentalGate
          isOpen
          onClose={() => !passed.current && navigate(-1)}
          onSuccess={() => {
            passed.current = true;
            setUnlocked(true);
          }}
        />
      </div>
    );
  }

  return (
    <div className="g-screen">
      <div className="play-col">
        <div className="g-topbar">
          <button className="g-iconbtn" aria-label="Назад" onClick={() => navigate(-1)}>
            ←
          </button>
          <div style={{ flex: 1, fontWeight: 900, fontFamily: 'var(--font-round)', color: 'var(--c-ink)' }}>Для батьків</div>
        </div>
        <div className="g-scroll">
          <ReportPanel />
          {profiles.length === 0 && <div className="g-card" style={small}>Профілів дітей ще немає.</div>}
          {profiles.map((child) => (
            <div key={child.id} className="g-card" style={{ textAlign: 'left', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontWeight: 900, fontSize: 18, color: 'var(--c-ink)' }}>{child.nickname}</span>
                  <select
                    aria-label="Клас"
                    value={profileClass(child)}
                    onChange={(e) => setProfileClass(child.id, e.target.value as ClassLevel, user?.id)}
                    style={{ ...small, border: '1px solid var(--c-line)', borderRadius: 8, padding: '2px 6px', background: '#fff', fontFamily: 'inherit' }}
                  >
                    {CLASS_LEVELS.map((c) => <option key={c} value={c}>{CLASS_META[c].title}</option>)}
                  </select>
                </span>
                <button className="g-btn ghost" style={{ width: 'auto', padding: '8px 12px', fontSize: 13 }} onClick={() => navigate(`/sheet/${child.id}`)}>
                  🖨️ Аркуш
                </button>
                <button className="g-btn soft" style={{ width: 'auto', padding: '8px 14px', fontSize: 13 }} onClick={() => setOpen(open === child.id ? null : child.id)}>
                  {open === child.id ? 'Згорнути' : '⚙️ План'}
                </button>
              </div>
              {open === child.id && (
                <>
                  <PlanEditor child={child} />
                  <RewardEditor child={child} />
                </>
              )}
              <Week child={child} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
