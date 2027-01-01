import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import { fetchAttempts, fetchDailyPlan, fetchMastery, fetchOfflineTasks, fetchSkills, fetchSkillPrerequisites } from '@/school/db';
import { computeStreakDays, groupProgressBySubject, recentActivities } from '@/school/progress-core';
import { buildParentInsight } from '@/school/insights-core';
import { getWeeklyReport } from '@/school/report';
import { buildCabinet, type Cabinet } from '@/school/parent-cabinet-core';
import { loadFacts, supabaseEventSource } from '@/school/cabinet-source';
import { getOrCreateTodayPlan } from '@/school/planner';
import { completeOfflineTask } from '@/school/offline';
import { describeOfflineTask } from '@/school/offline-core';
import { countCompleted, partitionPlanItems, sortPlanItems } from '@/pages/dayplan-core';
import { GAMES, gameSkills, gamesForClass, getGame, profileClass, SUBJECT_META } from '@/games/registry';
import type { ClassLevel, Subject } from '@/games/types';
import { CLASS_META } from '@/games/types';
import type { WeeklyReport as WeeklyReportData } from '@/school/report-core';
import WeeklyReportCard from '@/components/WeeklyReport';
import type { Attempt, DailyPlan, DailyPlanItem, OfflineTask, Skill, SkillMastery, SkillPrerequisite } from '@/school/types';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  User,
  BarChart3,
  Calendar,
  Trash2,
  Flame,
  Star,
  Target,
  Lightbulb,
  Hourglass,
  CheckCircle2,
  RefreshCw,
  Gamepad2,
  AlertTriangle,
} from 'lucide-react';

/** skillId → ігри, доступні класу дитини (з урахуванням skillsFor), для кнопки «потренувати». */
function classGamesBySkill(cls: ClassLevel): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const g of gamesForClass(cls)) {
    const ids = new Set([1, 2, 3].flatMap((d) => gameSkills(g, d, cls)));
    for (const sid of ids) map.set(sid, [...(map.get(sid) ?? []), g.id]);
  }
  return map;
}

export default function ParentDashboard() {
  const navigate = useNavigate();
  const { user, deleteAccount, clearError, error: authError, loading: authLoading } = useAuthStore();
  const { profiles, activeProfile, deleteProfile, loadProfiles, selectProfile } = useProfileStore();

  const [confirmDeleteType, setConfirmDeleteType] = useState<'none' | 'account' | 'profile'>('none');
  const [targetProfileId, setTargetProfileId] = useState<string | null>(null);

  // ---- Прогрес навчання (E1) ----
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [masteryRows, setMasteryRows] = useState<SkillMastery[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [prereqs, setPrereqs] = useState<SkillPrerequisite[]>([]);
  const [cabinetFacts, setCabinetFacts] = useState<Awaited<ReturnType<typeof loadFacts>> | null>(null);
  const [weekly, setWeekly] = useState<WeeklyReportData | null>(null);
  const [todayPlan, setTodayPlan] = useState<{ plan: DailyPlan; items: DailyPlanItem[] } | null>(null);
  const [offlineById, setOfflineById] = useState<Record<string, OfflineTask>>({});
  const [planBusy, setPlanBusy] = useState(false);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState<string | null>(null);

  // Пряме відкриття /parent або оновлення сторінки: стор профілів ще порожній.
  useEffect(() => {
    if (profiles.length === 0) void loadProfiles(user?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (selectedProfileId) return;
    const fallback = activeProfile?.id ?? profiles[0]?.id ?? null;
    if (fallback) setSelectedProfileId(fallback);
  }, [activeProfile, profiles, selectedProfileId]);

  useEffect(() => {
    if (!selectedProfileId) return;
    let cancelled = false;
    setProgressLoading(true);
    setProgressError(null);
    const today = new Date().toISOString().slice(0, 10);
    Promise.all([
      fetchSkills(),
      fetchMastery(selectedProfileId),
      fetchAttempts(selectedProfileId),
      getWeeklyReport(selectedProfileId, today),
      fetchDailyPlan(selectedProfileId, today),
      fetchOfflineTasks(),
      fetchSkillPrerequisites(), // P1: без DAG не побачити, що затик — у передумові
      loadFacts(supabaseEventSource, selectedProfileId, Date.now()),
    ])
      .then(([skillsRes, masteryRes, attemptsRes, weeklyRes, planRes, offlineRes, prereqRes, factsRes]) => {
        if (cancelled) return;
        setCabinetFacts(factsRes);
        setSkills(skillsRes);
        setMasteryRows(masteryRes);
        setAttempts(attemptsRes);
        setWeekly(weeklyRes);
        setTodayPlan(planRes);
        setOfflineById(Object.fromEntries(offlineRes.map((t) => [t.id, t])));
        setPrereqs(prereqRes);
      })
      .catch(() => {
        if (!cancelled) setProgressError('Не вдалося завантажити прогрес.');
      })
      .finally(() => {
        if (!cancelled) setProgressLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProfileId]);

  const subjectsProgress = useMemo(() => groupProgressBySubject(skills, masteryRows), [skills, masteryRows]);
  const recent = useMemo(() => recentActivities(attempts, 5), [attempts]);
  const streak = useMemo(() => computeStreakDays(attempts, new Date().toISOString().slice(0, 10)), [attempts]);

  // P1 — головна відповідь батькові: не «60% прогресу», а «де затик і що робити».
  // skillId → ігри, що тренують навичку (беремо з реєстру: та сама привʼязка, що живить mastery).
  const gamesBySkill = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const g of GAMES) {
      const ids = new Set(Object.values(g.skillIds ?? {}).flat());
      for (const sid of ids) map.set(sid, [...(map.get(sid) ?? []), g.id]);
    }
    return map;
  }, []);

  const insight = useMemo(
    () => buildParentInsight({ skills, mastery: masteryRows, prereqs, attempts, gamesBySkill }),
    [skills, masteryRows, prereqs, attempts, gamesBySkill],
  );
  const selectedProfile = profiles.find((p) => p.id === selectedProfileId) ?? null;

  const cabinet: Cabinet | null = useMemo(() => {
    if (!cabinetFacts || !selectedProfile) return null;
    const cls = profileClass(selectedProfile);
    return buildCabinet({
      facts: cabinetFacts.facts,
      now: Date.now(),
      skills,
      mastery: masteryRows,
      classLevel: cls,
      skillsOf: (gameId, level) => {
        const g = getGame(gameId);
        return g ? gameSkills(g, level, cls) : [];
      },
      gamesBySkill: classGamesBySkill(cls),
    });
  }, [cabinetFacts, selectedProfile, skills, masteryRows]);

  const formatGameLabel = (gameId: string | null) => {
    if (!gameId) return 'Гра';
    return getGame(gameId)?.title ?? 'Гра';
  };

  const formatDay = (iso: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short' }).format(new Date(iso));

  const handleDeleteAccount = async () => {
    if (await deleteAccount()) navigate('/');
  };

  const handleDeleteProfile = async () => {
    if (targetProfileId) {
      await deleteProfile(targetProfileId, user?.id);
      setConfirmDeleteType('none');
      setTargetProfileId(null);
    }
  };

  // ---- Керування планом дня (E2) ----
  const handleCreatePlan = async () => {
    if (!selectedProfileId) return;
    const today = new Date().toISOString().slice(0, 10);
    setPlanBusy(true);
    try {
      setTodayPlan(await getOrCreateTodayPlan(selectedProfileId, today));
    } catch {
      setProgressError('Не вдалося створити план дня.');
    } finally {
      setPlanBusy(false);
    }
  };

  const handleVerifyOffline = async (itemId: string) => {
    setPlanBusy(true);
    try {
      await completeOfflineTask(itemId);
      setTodayPlan((prev) =>
        prev
          ? { ...prev, items: prev.items.map((it) => (it.id === itemId ? { ...it, status: 'done' } : it)) }
          : prev,
      );
    } catch {
      setProgressError('Не вдалося підтвердити виконання.');
    } finally {
      setPlanBusy(false);
    }
  };

  return (
    <div className="pd-shell">
      <div className="pd-scroll">
        <div className="pd-wrap">
          {/* Topbar */}
          <div className="pd-topbar">
            <div className="pd-topbar-left">
              <button className="pd-back" onClick={() => navigate('/onboarding?pick=1')} aria-label="Назад">
                <ArrowLeft size={18} strokeWidth={2} />
              </button>
              <span className="font-display" style={{ fontSize: '15px', color: 'var(--text-dark)', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <BarChart3 size={18} strokeWidth={2} style={{ color: 'var(--primary)' }} />
                КАБІНЕТ БАТЬКІВ
              </span>
            </div>
            <div className="pd-account">
              <User size={16} strokeWidth={2} style={{ flexShrink: 0 }} />
              <span className="pd-account-email">{user ? user.email : 'Гість (Офлайн-режим)'}</span>
            </div>
          </div>

          {/* Перемикач профілю — веб-таби */}
          {profiles.length > 1 && (
            <div className="pd-profiles">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedProfileId(p.id)}
                  className={`pd-profile-tab${p.id === selectedProfileId ? ' active' : ''}`}
                >
                  <span>{p.nickname}</span>
                </button>
              ))}
            </div>
          )}

          {/* Прогрес навчання (E1) + План на сьогодні (E2) — 2-колонковий грід */}
          {profiles.length > 0 && selectedProfile && (
            <div className="pd-grid">
              {/* Ліва колонка: прогрес навчання */}
              <div className="pd-col">
                <div className="font-display pd-section-title">ПРОГРЕС НАВЧАННЯ</div>

                {progressLoading && (
                  <div className="card-clay" style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>
                    Завантаження прогресу…
                  </div>
                )}

                {progressError && (
                  <div className="card-clay" style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: 'var(--secondary-dark)', fontWeight: 700 }}>
                    {progressError}
                  </div>
                )}

                {/* P1 — інсайт: перше, що бачить батько. Не цифра прогресу, а що робити. */}
                {!progressLoading && !progressError && (
                  <div
                    className="card-clay"
                    style={{
                      padding: '16px 18px',
                      marginBottom: '12px',
                      background: insight.kind === 'prerequisite-gap' ? '#FFF7E6' : 'var(--c-primary-soft)',
                      border: `1px solid ${insight.kind === 'prerequisite-gap' ? '#FCEFC7' : '#DAD3FF'}`,
                    }}
                  >
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                      {(() => {
                        const InsightIcon =
                          insight.kind === 'prerequisite-gap'
                            ? Target
                            : insight.kind === 'struggling-skill'
                              ? Lightbulb
                              : insight.kind === 'not-enough-data'
                                ? Hourglass
                                : CheckCircle2;
                        return <InsightIcon size={20} strokeWidth={2} style={{ flexShrink: 0, color: 'var(--primary)' }} />;
                      })()}
                      <div style={{ minWidth: 0 }}>
                        <div className="font-display" style={{ fontSize: '14px', color: 'var(--text-dark)', marginBottom: '4px' }}>
                          {insight.title}
                        </div>
                        <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                          {insight.why}
                        </div>
                      </div>
                    </div>

                    {insight.actions.length > 0 && (
                      <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {insight.actions.map((a, i) => (
                          <div key={i} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <ArrowRight size={13} strokeWidth={2} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                            <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-dark)', flex: 1, minWidth: 0 }}>
                              {a.label}
                            </span>
                            {a.gameId && (
                              <button
                                className="pd-profile-tab"
                                style={{ flexShrink: 0, fontSize: '11px', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                onClick={() => navigate(`/game/${a.gameId}`)}
                              >
                                Відкрити
                                <ChevronRight size={13} strokeWidth={2} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!progressLoading && !progressError && cabinet && (
                  <div data-testid="cabinet-week" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div className="card-clay" style={{ padding: '16px' }}>
                      <div className="font-display" style={{ fontSize: '12px', color: 'var(--text-dark)', marginBottom: '8px' }}>ЦЕЙ ТИЖДЕНЬ</div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-dark)' }}>
                        Днів із заняттями: {cabinet.activeDays} з 7 · ігор: {cabinet.games}
                        {cabinet.minutes !== null && ` · ${cabinet.minutes} хв`}
                      </div>
                      <div style={{ display: 'flex', gap: '4px', marginTop: '10px' }} aria-hidden>
                        {cabinet.days.map((d) => (
                          <div
                            key={d.day}
                            title={d.day}
                            style={{ flex: 1, height: '8px', borderRadius: '4px', background: d.games > 0 ? 'var(--success)' : 'var(--surface-soft)' }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="card-clay" style={{ padding: '16px' }} data-testid="cabinet-hard">
                      <div className="font-display" style={{ fontSize: '12px', color: 'var(--text-dark)', marginBottom: '8px' }}>ДЕ ВАЖКО</div>
                      {cabinet.hard.length === 0 ? (
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>
                          Поки що нічого тривожного. Тема зʼявиться тут, коли дитина дасть щонайменше 5 відповідей і часто помилятиметься.
                        </div>
                      ) : (
                        cabinet.hard.map((h) => (
                          <div key={h.skillId} style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: '6px 0' }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-dark)' }}>{h.title}</div>
                              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>
                                помилок {h.wrong}, підказок {h.hints} з {h.answers} відповідей
                              </div>
                            </div>
                            {h.gameId && (
                              <button
                                className="pd-profile-tab"
                                style={{ flexShrink: 0, fontSize: '12px', minHeight: '44px', padding: '4px 12px' }}
                                onClick={() => {
                                  // гра йде за активною дитиною — спершу та, чий кабінет відкрито
                                  if (selectedProfileId) selectProfile(selectedProfileId);
                                  navigate(`/game/${h.gameId}`);
                                }}
                              >
                                Потренувати
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="card-clay" style={{ padding: '16px' }}>
                      <div className="font-display" style={{ fontSize: '12px', color: 'var(--text-dark)', marginBottom: '8px' }}>ПРОЙДЕНІ ТЕМИ</div>
                      {cabinet.practiced.length === 0 ? (
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>Цього тижня ще не було завершених ігор.</div>
                      ) : (
                        cabinet.practiced.map((p) => (
                          <div key={p.skillId} style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-dark)', padding: '3px 0' }}>
                            {p.mastered ? '✅' : '▫️'} {p.title}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="card-clay" style={{ padding: '16px' }} data-testid="cabinet-program">
                      <div className="font-display" style={{ fontSize: '12px', color: 'var(--text-dark)', marginBottom: '8px' }}>ПРОГРАМА КЛАСУ</div>
                      {cabinet.program.total === 0 ? (
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>Для цього класу ще немає списку тем.</div>
                      ) : (
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-dark)' }}>
                          Пройдено {cabinet.program.mastered} · в роботі {cabinet.program.inProgress} · не починали {cabinet.program.notStarted}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {!progressLoading && !progressError && (
                  <>
                    <div
                      className="card-clay"
                      style={{ padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-dark)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Flame size={16} strokeWidth={2} style={{ color: 'var(--c-orange)' }} />
                        Серія днів поспіль
                      </div>
                      <div className="font-display" style={{ fontSize: '18px', color: 'var(--primary)' }}>
                        {streak}
                      </div>
                    </div>

                    {subjectsProgress.length === 0 && (
                      <div className="card-clay" style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>
                        Ще немає даних про навички.
                      </div>
                    )}

                    {subjectsProgress.map((subj) => (
                      <div key={subj.subject} className="card-clay" style={{ padding: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-dark)' }}>{SUBJECT_META[subj.subject as Subject]?.title ?? subj.subject}</div>
                          <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--primary)' }}>{subj.masteryPct}%</div>
                        </div>
                        <div
                          style={{
                            height: '10px',
                            borderRadius: '6px',
                            background: 'var(--surface-soft)',
                            overflow: 'hidden',
                            marginBottom: '10px',
                          }}
                        >
                          <div style={{ width: `${subj.masteryPct}%`, height: '100%', background: 'var(--success)' }} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {subj.strands.map((s) => (
                            <div
                              key={s.strand}
                              style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', flexWrap: 'wrap', gap: '4px' }}
                            >
                              <span>{s.strand}</span>
                              <span>
                                {s.mastered}/{s.total} засвоєно · {s.frontier} у роботі
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    <div className="font-display" style={{ fontSize: '11px', color: 'var(--text-dark)', margin: '6px 0 2px' }}>
                      ОСТАННІ ЗАНЯТТЯ
                    </div>
                    {recent.length === 0 ? (
                      <div className="card-clay" style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>
                        Ще не було жодної спроби.
                      </div>
                    ) : (
                      recent.map((a, i) => (
                        <div
                          key={i}
                          className="card-clay"
                          style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-dark)' }}>{formatGameLabel(a.game_id)}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>{formatDay(a.created_at)}</div>
                          </div>
                          <div
                            style={{
                              fontSize: '13px',
                              fontWeight: 800,
                              flexShrink: 0,
                              color: a.correct === a.total ? 'var(--success-dark)' : 'var(--text-dark)',
                            }}
                          >
                            {a.correct}/{a.total}
                          </div>
                        </div>
                      ))
                    )}
                  </>
                )}
              </div>

              {/* Права колонка: тижневий звіт + план на сьогодні */}
              <div className="pd-col">
                {!progressLoading && !progressError && weekly && <WeeklyReportCard report={weekly} />}

                <div>
                  <div className="font-display pd-section-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Calendar size={14} strokeWidth={2} />
                    ПЛАН НА СЬОГОДНІ
                  </div>

                  {!todayPlan ? (
                    <div className="card-clay" style={{ padding: '16px', textAlign: 'center' }}>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '12px' }}>
                        Дитина ще не починала «Мій день» сьогодні.
                      </div>
                      <button
                        className="btn-clay"
                        onClick={handleCreatePlan}
                        disabled={planBusy}
                        style={{ padding: '8px 16px', fontSize: '12px' }}
                      >
                        {planBusy ? 'Створення…' : 'Створити план дня'}
                      </button>
                    </div>
                  ) : (
                    (() => {
                      const items = sortPlanItems(todayPlan.items);
                      const { screen, offline } = partitionPlanItems(items);
                      return (
                        <>
                          <div
                            className="card-clay"
                            style={{ padding: '14px 16px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                          >
                            <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-dark)' }}>Виконано</div>
                            <div className="font-display" style={{ fontSize: '16px', color: 'var(--primary)' }}>
                              {countCompleted(items)}/{items.length}
                            </div>
                          </div>

                          {items.length === 0 && (
                            <div className="card-clay" style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>
                              План порожній.
                            </div>
                          )}

                          {screen.map((it) => {
                            const game = it.ref_id ? getGame(it.ref_id) : undefined;
                            const done = it.status !== 'pending';
                            return (
                              <div
                                key={it.id}
                                className="card-clay"
                                style={{ padding: '12px 16px', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}
                              >
                                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-dark)', minWidth: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  {it.kind === 'review' ? (
                                    <RefreshCw size={14} strokeWidth={2} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                                  ) : (
                                    <Gamepad2 size={14} strokeWidth={2} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                                  )}
                                  {game?.title ?? 'Гра'}
                                </div>
                                <div style={{ fontSize: '12px', fontWeight: 800, flexShrink: 0, color: done ? 'var(--success-dark)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  {done && <CheckCircle2 size={14} strokeWidth={2} />}
                                  {done ? 'зроблено' : 'очікує'}
                                </div>
                              </div>
                            );
                          })}

                          {offline.map((it) => {
                            const task = it.ref_id ? offlineById[it.ref_id] : undefined;
                            const view = task ? describeOfflineTask(task) : null;
                            const done = it.status !== 'pending';
                            return (
                              <div
                                key={it.id}
                                className="card-clay"
                                style={{ padding: '12px 16px', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}
                              >
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-dark)' }}>
                                    {view?.icon ?? '📝'} {task?.title ?? 'Офлайн-завдання'}
                                  </div>
                                  {view?.summary && (
                                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600, marginTop: '2px' }}>
                                      {view.summary}
                                    </div>
                                  )}
                                </div>
                                {done ? (
                                  <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--success-dark)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <CheckCircle2 size={14} strokeWidth={2} />
                                    зроблено
                                  </div>
                                ) : (
                                  <button
                                    className="btn-clay"
                                    onClick={() => handleVerifyOffline(it.id)}
                                    disabled={planBusy}
                                    style={{ padding: '6px 12px', fontSize: '11px', flexShrink: 0 }}
                                  >
                                    Підтвердити
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </>
                      );
                    })()
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Учні */}
          <div className="pd-section">
            <div className="font-display pd-section-title">УЧНІ ({profiles.length})</div>

            <div className="pd-students-grid">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="card-clay"
                  style={{
                    padding: '14px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: '800', fontSize: '15px', color: 'var(--text-dark)', overflowWrap: 'anywhere' }}>
                      {p.nickname}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                      <span>{CLASS_META[profileClass(p)].short} ·</span>
                      <Star size={12} strokeWidth={2} style={{ color: 'var(--c-gold)', flexShrink: 0 }} fill="var(--c-gold)" />
                      {p.total_stars} зірочок
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setTargetProfileId(p.id);
                      setConfirmDeleteType('profile');
                    }}
                    style={{
                      background: 'var(--secondary-light)',
                      border: '2px solid var(--border-color)',
                      borderRadius: '50%',
                      width: '36px',
                      height: '36px',
                      fontSize: '16px',
                      cursor: 'pointer',
                      flexShrink: 0,
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      boxShadow: '0 2px 0 var(--border-color)',
                    }}
                    aria-label="Видалити профіль"
                  >
                    <Trash2 size={16} strokeWidth={2} />
                  </button>
                </div>
              ))}

              {profiles.length === 0 && (
                <div style={{
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: '13px',
                  padding: '24px',
                  border: '3px dashed var(--text-muted)',
                  borderRadius: 'var(--border-radius-md)',
                }}>
                  Немає зареєстрованих учнів.
                </div>
              )}
            </div>
          </div>

          {/* GDPR settings */}
          {user && (
            <div className="pd-section" style={{
              background: 'rgba(255, 107, 107, 0.08)',
              border: '3px solid var(--secondary)',
              borderRadius: 'var(--border-radius-md)',
              padding: '18px',
              boxShadow: '0 4px 0 var(--border-color)',
            }}>
              <h4 className="font-display" style={{
                fontSize: '12px',
                color: 'var(--secondary-dark)',
              }}>
                Конфіденційність (GDPR)
              </h4>
              <p style={{
                fontSize: '11px',
                color: 'var(--text-dark)',
                lineHeight: '1.5',
                marginTop: '8px',
                fontWeight: '600',
              }}>
                Ви маєте право безповоротно видалити свій обліковий запис. При видаленні акаунта всі профілі дітей та результати навчання будуть автоматично видалені з наших серверів.
              </p>

              <button
                onClick={() => {
                  clearError(); // помилка могла лишитись від входу
                  setConfirmDeleteType('account');
                }}
                className="btn-clay secondary"
                style={{
                  marginTop: '14px',
                  padding: '8px 16px',
                  fontSize: '11px',
                  borderRadius: 'var(--border-radius-sm)',
                }}
              >
                Видалити мій акаунт
              </button>
            </div>
          )}

          {/* Back button */}
          <button
            onClick={() => navigate('/onboarding?pick=1')}
            className="btn-clay"
            style={{ width: '100%', marginTop: '32px' }}
          >
            Повернутися до гравців
          </button>
        </div>
      </div>

      {/* Confirmation Dialogs */}
      {confirmDeleteType !== 'none' && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(31, 27, 58, 0.7)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(4px)',
          padding: '24px',
        }}>
          <div className="card-clay" style={{
            background: 'var(--surface-card)',
            padding: '24px 20px',
            width: '100%',
            maxWidth: '400px',
            textAlign: 'center',
          }}>
            <AlertTriangle size={36} strokeWidth={1.75} style={{ color: 'var(--secondary-dark)' }} />

            <h3 className="font-display" style={{
              fontSize: '15px',
              color: 'var(--text-dark)',
              marginTop: '8px',
            }}>
              {confirmDeleteType === 'account' ? 'ВИДАЛИТИ АКАУНТ?' : 'ВИДАЛИТИ ПРОФІЛЬ?'}
            </h3>

            <p style={{
              fontSize: '12px',
              color: 'var(--text-muted)',
              marginTop: '8px',
              lineHeight: '1.5',
              fontWeight: '600',
            }}>
              {confirmDeleteType === 'account'
                ? 'Ця дія є остаточною. Усі накопичені зірочки та профілі ваших дітей будуть безповоротно видалені!'
                : 'Прогрес та ігрова статистика учня будуть назавжди стерті.'
              }
            </p>

            {confirmDeleteType === 'account' && authError && (
              <p role="alert" style={{ fontSize: '14px', color: 'var(--secondary-dark)', marginTop: '12px', lineHeight: '1.5', fontWeight: '800' }}>
                {authError}
              </p>
            )}

            <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
              <button
                onClick={() => {
                  clearError();
                  setConfirmDeleteType('none');
                  setTargetProfileId(null);
                }}
                className="btn-clay"
                style={{
                  flex: 1,
                  background: 'var(--surface-soft)',
                  color: 'var(--text-dark)',
                  padding: '10px',
                }}
              >
                Ні
              </button>

              <button
                onClick={confirmDeleteType === 'account' ? handleDeleteAccount : handleDeleteProfile}
                disabled={authLoading}
                className="btn-clay secondary"
                style={{
                  flex: 1,
                  padding: '10px',
                }}
              >
                {authLoading ? 'Видалення...' : 'Так, видалити'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
