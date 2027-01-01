import { useEffect, useReducer, useCallback, useState, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import confetti from 'canvas-confetti';
import { useAuthStore } from '@/stores/useAuthStore';
import { gameSkills } from './registry';
import { useProfileStore } from '@/stores/useProfileStore';
import { recordActivity } from '@/utils/activity';
import { logGame } from '@/school/game-log';
import { track, setCurrentGame } from '@/analytics';
import { sendGameEvent } from '@/school/report-sync';
import { scheduleFamilySync } from '@/school/family-sync-run';
import { fetchPrereqHint, type PrereqHint } from '@/school/hint';
import { isWeakResult, buildPrereqHintMessage } from '@/school/hint-core';
import { encouragementFor } from './shared/encouragement';
import PetFinish from '@/pets/PetFinish';
import SparkBar from '@/pets/SparkBar';
import { QUICK_EXIT_MS, noteQuickExit } from './quick-exits';
import { earn, loadSparks, saveSparks } from '@/pets/sparks';
import { localDay } from '@/school/game-log';
import { CloseButton, FiveStars, PreschoolProvider, SKY, SkyScene } from './shared/preschool';
import ExitDialog from './shared/ExitDialog';
import { PuzzleHelpCtx, type PuzzleHelp } from './puzzles/shared';
import { sfx } from '@/utils/sfx';
import {
  type GameDefinition,
  type ProfileLevel,
  type ClassLevel,
  type GameLevel,
  type AnswerState,
  type LevelData,
  BOARD_DONE,
  levelStars,
  unlockedAfter,
  type GameExplain,
} from './types';

const FEEDBACK_CORRECT_MS = 850;
const FEEDBACK_WRONG_MS = 1600;
/** Є пояснення «чому» (💡) — підсвітка відповіді триває довше, щоб дитина встигла натиснути значок. */
const FEEDBACK_WITH_WHY_MS = 2300;

interface ShellState {
  levelData: LevelData;
  difficulty: GameLevel;
  roundIndex: number;
  mistakes: number;
  answerState: AnswerState;
  finished: boolean;
  stars: 0 | 1 | 2 | 3;
  /** Номер запуску рівня (11.10): ключ компонента гри — інакше після зміни складності на місці
   *  гра з тим самим round.id («r0») не перезапускається й тримає варіанти від попереднього рівня. */
  epoch: number;
}

type Action =
  | { type: 'CORRECT' }
  | { type: 'WRONG' }
  | { type: 'CLEAR_FEEDBACK' }
  | { type: 'MISTAKE' }
  | { type: 'ADVANCE' }
  | { type: 'FINISH' }
  | { type: 'RESET'; levelData: LevelData; difficulty: GameLevel };

function reducer(state: ShellState, action: Action): ShellState {
  switch (action.type) {
    case 'CORRECT':
      if (state.answerState !== 'idle') return state;
      return { ...state, answerState: 'correct' };
    case 'WRONG':
      if (state.answerState !== 'idle') return state;
      return { ...state, answerState: 'incorrect', mistakes: state.mistakes + 1 };
    case 'CLEAR_FEEDBACK':
      if (state.answerState !== 'incorrect') return state;
      return { ...state, answerState: 'idle' };
    case 'MISTAKE':
      return { ...state, mistakes: state.mistakes + 1 };
    case 'ADVANCE': {
      const next = state.roundIndex + 1;
      if (next >= state.levelData.rounds.length) {
        const stars = levelStars(state.mistakes, state.levelData);
        return { ...state, finished: true, stars, answerState: 'idle' };
      }
      return { ...state, roundIndex: next, answerState: 'idle' };
    }
    case 'FINISH': {
      const stars = levelStars(state.mistakes, state.levelData);
      return { ...state, finished: true, stars, answerState: 'idle' };
    }
    case 'RESET':
      return {
        levelData: action.levelData,
        difficulty: action.difficulty,
        roundIndex: 0,
        mistakes: 0,
        answerState: 'idle',
        finished: false,
        stars: 0,
        epoch: state.epoch + 1,
      };
    default:
      return state;
  }
}

interface GameShellProps {
  game: GameDefinition;
  level: ProfileLevel;
  /** Навчальний клас дитини (G2) — для двовісних генераторів. */
  classLevel: ClassLevel;
  profileId: string;
  onExit: () => void;
  /** Дошкілля: «Далі» — наступна гра в місці (якщо є). */
  onNext?: () => void;
}

/**
 * 💡 «Чому так?» (11.10.2026): значок на час підсвітки відповіді; натиснула — опис по кроках.
 * Головне зелене «як правильно», причина помилки — дрібним і нейтрально (EP1).
 */
function WhyCorner({ explain, open, onOpen, onClose, mistakes }: {
  explain: GameExplain | null; open: boolean; onOpen: () => void; onClose: () => void; mistakes?: number;
}) {
  if (!explain) return null;
  if (!open) {
    return (
      <button type="button" aria-label="Чому так?" onClick={onOpen}
        style={{ alignSelf: 'center', marginTop: 12, border: 0, cursor: 'pointer', background: '#FEF3C7', borderRadius: 999,
          padding: '8px 16px', fontWeight: 800, fontSize: 15, color: '#92400E', boxShadow: '0 3px 0 #F5D58A', animation: 'fadeInUp .25s ease both' }}>
        💡 Чому так?
      </button>
    );
  }
  return (
    <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12, animation: 'fadeInUp .3s ease both' }}>
      {mistakes !== undefined && mistakes > 0 && (
        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 14.5, color: 'var(--c-primary)' }}>{encouragementFor(mistakes)}</div>
      )}
      <div style={{ background: 'var(--c-ok-bg)', border: '1px solid var(--c-ok-line)', borderRadius: 'var(--c-r-sm)', padding: '14px 16px' }}>
        <div style={{ fontWeight: 900, fontSize: 12, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--c-ok-ink)', marginBottom: 8 }}>Чому так 👇</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {explain.steps.map((st, i) => (
            <div key={i} style={{ display: 'flex', gap: 9, fontWeight: 800, fontSize: 15, color: 'var(--c-ok-ink)' }}>
              <span style={{ flexShrink: 0 }}>✓</span>
              <span>{st}</span>
            </div>
          ))}
        </div>
      </div>
      {explain.why && <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-mut)', textAlign: 'center', lineHeight: 1.4 }}>💡 {explain.why}</div>}
      <button className="g-btn primary" ref={(el) => el?.scrollIntoView?.({ block: 'nearest' })} onClick={onClose}>Зрозуміло →</button>
    </div>
  );
}

export default function GameShell({ game, level, classLevel, profileId, onExit, onNext }: GameShellProps) {
  const { user } = useAuthStore();
  const { progress, updateProgress, profiles } = useProfileStore();

  // Найвища відкрита складність для цієї гри в цього профілю (з level gate).
  // Завжди свіжа: рівень могли відкрити вже в цьому запуску, а потім узяти «Простіше».
  // Гру це не рестартує: початковий стан нижче береться лише при монтуванні.
  const saved = progress[profileId]?.[game.id]?.level;
  const top = game.topLevel ?? 3;
  const prevUnlocked: GameLevel = saved === 2 || saved === 3 || (saved === 4 && top === 4) ? saved : 1;

  const [state, dispatch] = useReducer(reducer, undefined, (): ShellState => {
    const levelData = game.generate(prevUnlocked, level, classLevel);
    return {
      levelData,
      difficulty: prevUnlocked,
      roundIndex: 0,
      mistakes: 0,
      answerState: 'idle',
      finished: false,
      stars: 0,
      epoch: 0,
    };
  });

  // EP12: підказка про непокриту передумову (skill-graph A2 + mastery A4), коли
  // результат слабкий. null поки не завантажено/не застосовно — екран результату
  // рендериться без неї (не блокує).
  const [prereqHint, setPrereqHint] = useState<PrereqHint | null>(null);

  // EP1: пояснення «чому» для поточної помилки (null — гра його не дає).
  const [explain, setExplain] = useState<GameExplain | null>(null);
  const [explainOpen, setExplainOpen] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  const [gained, setGained] = useState<number | null>(null);
  const pendingRef = useRef<'ADVANCE' | 'CLEAR_FEEDBACK'>('ADVANCE');
  const explainAtRef = useRef(0);
  const [boardFilled, setBoardFilled] = useState(0);
  const [leaving, setLeaving] = useState(false);
  /** Місце під полем для «Не виходить?» (головоломки): поза прокруткою і збільшенням поля. */
  const [helpSlot, setHelpSlot] = useState<HTMLElement | null>(null);
  /** Помилки на поточному завданні: 1 — підбадьорити, 2 — показати відповідь. */
  const [roundMistakes, setRoundMistakes] = useState(0);

  const round = state.levelData.rounds[Math.min(state.roundIndex, state.levelData.rounds.length - 1)];
  const total = state.levelData.rounds.length;

  const checkCorrect = useCallback(
    (answer: unknown) =>
      game.isCorrect ? game.isCorrect(round, answer) : answer === round.answer,
    [game, round],
  );

  // Аналітика: номер спроби й час від показу завдання; скидається, коли змінилось завдання.
  const attemptRef = useRef(0);
  const taskStartRef = useRef(Date.now());
  const runRef = useRef({ started: Date.now(), finishedEpoch: -1, task: 0, level: 1 });
  const abandonRef = useRef<{ epoch: number; timer: number; abandon: () => void } | null>(null);
  if (state.finished) runRef.current.finishedEpoch = state.epoch;
  // завдання й рівень — в ефекті, не в рендері: прибирання запуску нижче має бачити старі значення
  useEffect(() => {
    attemptRef.current = 0;
    setRoundMistakes(0);
    taskStartRef.current = Date.now();
    runRef.current.task = state.roundIndex + 1;
    runRef.current.level = state.difficulty;
  }, [state.roundIndex, state.epoch, state.difficulty]);

  // game_start на кожен запуск рівня; game_abandon, якщо пішли до фіналу (відкладено на тик:
  // StrictMode імітує розмонтування й одразу монтує знову — це не вихід).
  useEffect(() => {
    const pending = abandonRef.current;
    if (pending) window.clearTimeout(pending.timer);
    abandonRef.current = null;
    if (!pending || pending.epoch !== state.epoch) {
      pending?.abandon(); // новий запуск (ще раз, інший рівень): попередній закриваємо одразу
      runRef.current.started = Date.now();
      const from = new URLSearchParams(window.location.search).get('from') ?? 'direct';
      track('game_start', { gameId: game.id, level: state.difficulty, from });
    }
    setCurrentGame(game.id);
    const epoch = state.epoch;
    const run = runRef.current;
    return () => {
      const payload = { gameId: game.id, level: run.level, task: run.task };
      const quick = epoch === 0 && Date.now() - run.started < QUICK_EXIT_MS;
      const abandon = () => {
        if (run.finishedEpoch !== epoch) track('game_abandon', payload);
      };
      const timer = window.setTimeout(() => {
        abandonRef.current = null;
        abandon();
        if (quick && run.finishedEpoch !== epoch) noteQuickExit(profileId, game.id);
        setCurrentGame(undefined);
      }, 0);
      abandonRef.current = { epoch, timer, abandon };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.epoch]);

  const handleAnswer = useCallback(
    (answer: unknown) => {
      if (state.answerState !== 'idle' || state.finished) return;

      // Board-based ігри шлють сентінел завершення поля.
      if (answer === BOARD_DONE) {
        dispatch({ type: 'FINISH' });
        return;
      }

      // 11.10 (рішення Тараса): пояснення «чому» не вискакує саме — після відповіді поруч зʼявляється 💡,
      // натиснула — пауза й опис, «Зрозуміло» — далі. Правильна відповідь підсвічується, як і раніше.
      const ok = checkCorrect(answer);
      attemptRef.current += 1;
      track('task_answer', { gameId: game.id, task: state.roundIndex + 1, correct: ok, ms: Date.now() - taskStartRef.current, attempt: attemptRef.current });
      const why = game.explain?.(round, answer) ?? null;
      setExplain(why);
      setExplainOpen(false);
      const next = ok ? 'ADVANCE' : 'CLEAR_FEEDBACK';
      pendingRef.current = next;
      dispatch({ type: ok ? 'CORRECT' : 'WRONG' });
      if (ok) sfx('correct');
      else { sfx('wrong'); setRoundMistakes((n) => n + 1); }
      if (ok) confetti({ particleCount: 45, spread: 42, origin: { y: 0.65 }, disableForReducedMotion: true });
      const ms = why ? FEEDBACK_WITH_WHY_MS : ok ? FEEDBACK_CORRECT_MS : FEEDBACK_WRONG_MS;
      timerRef.current = window.setTimeout(() => { setExplain(null); dispatch({ type: next }); }, ms);
    },
    [state.answerState, state.finished, state.roundIndex, checkCorrect, game, round],
  );

  /** 💡 — пауза: таймер переходу зупиняємо, поки дитина читає. */
  const openExplain = useCallback(() => {
    window.clearTimeout(timerRef.current);
    // підказка — лише пояснення після помилки (далі нова спроба того самого); після правильної це не «важко»
    if (pendingRef.current === 'CLEAR_FEEDBACK') track('hint_used', { gameId: game.id, task: state.roundIndex + 1 });
    explainAtRef.current = Date.now();
    setExplainOpen(true);
  }, [game.id, state.roundIndex]);

  /** «Зрозуміло» — далі (правильно: наступне завдання; помилка: ще спроба того самого). */
  const dismissExplain = useCallback(() => {
    if (explainAtRef.current) track('explain_view', { topic: game.id, seconds: Math.round((Date.now() - explainAtRef.current) / 1000) });
    explainAtRef.current = 0;
    setExplain(null);
    setExplainOpen(false);
    dispatch({ type: pendingRef.current });
  }, [game.id]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  // ігри-поля повідомляють лише помилки; правильні рахує кабінет з game_finish (tasks, mistakes)
  const handleMistake = useCallback(() => {
    attemptRef.current += 1;
    sfx('wrong');
    track('task_answer', { gameId: game.id, task: state.roundIndex + 1, correct: false, ms: Date.now() - taskStartRef.current, attempt: attemptRef.current });
    dispatch({ type: 'MISTAKE' });
  }, [game.id, state.roundIndex]);

  // Зберегти прогрес при завершенні.
  useEffect(() => {
    if (!state.finished) return;
    const newUnlocked = unlockedAfter(state.difficulty, state.stars, prevUnlocked, top);
    sfx('win');
    confetti({ particleCount: 140, spread: 80, origin: { y: 0.5 }, disableForReducedMotion: true });
    recordActivity(profileId);
    // ігри-поля — одне «завдання» на все поле, тому не менше трьох іскор
    const reward = earn(loadSparks(profileId), game.id, Math.max(3, total), localDay(Date.now()));
    saveSparks(profileId, reward.sparks);
    setGained(reward.gained);
    track('game_finish', { gameId: game.id, level: state.difficulty, stars: state.stars, mistakes: state.mistakes, tasks: total, durationMs: Date.now() - runRef.current.started });
    if (newUnlocked > prevUnlocked) track('level_up', { gameId: game.id, level: newUnlocked });
    logGame(profileId, { at: Date.now(), gameId: game.id, difficulty: state.difficulty, mistakes: state.mistakes, stars: state.stars, total, cls: classLevel });
    const kid = profiles.find((p) => p.id === profileId);
    if (kid) sendGameEvent(kid, game, state.difficulty, state.mistakes);
    scheduleFamilySync();
    updateProgress(
      profileId,
      game.id,
      newUnlocked,
      state.stars,
      { at: new Date().toISOString(), difficulty: state.difficulty, mistakes: state.mistakes },
      user?.id,
    );

    // Засвоєння (11.10): окремого запису немає — db.ts рахує його з журналу logGame вище.

    // EP12: підказка про непокриту передумову. Скидаємо попередню одразу (щоб
    // не лишити з минулого проходження на цьому ж екрані фінішу), тоді, якщо
    // умови виконано, тягнемо нову fire-and-forget — так само не блокує екран
    // результату й гейтиться на user.id, як recordGameResult (гість не має
    // рядка в БД).
    setPrereqHint(null);
    const skillIds = gameSkills(game, state.difficulty, classLevel);
    if (skillIds.length > 0 && isWeakResult(state.stars)) {
      fetchPrereqHint(profileId, skillIds)
        .then(setPrereqHint)
        .catch((e) => console.warn('[hint] підказку пропущено:', e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.finished]);

  const GameComponent = game.Component;
  /** Дев-стенд або localhost — показуємо інструменти перевірки (перемикач рівня). */
  const DEV_HOST = import.meta.env.DEV || /^(localhost|127\.0\.0\.1|shkolyaryk-dev\.)/.test(window.location.hostname) && !Capacitor.isNativePlatform();
  const young = classLevel === 'preschool' || classLevel === 'grade1';
  const icon = young ? '🥕' : '⭐';
  const frame = { position: 'relative', width: '100%', height: '100%', background: SKY, overflow: 'hidden', display: 'flex', flexDirection: 'column' } as const;

  const restart = (d: GameLevel) => {
    // відповідь ще підсвічується — її таймер не має перегорнути завдання вже нового запуску
    window.clearTimeout(timerRef.current);
    setExplain(null);
    setExplainOpen(false);
    setGained(null);
    dispatch({ type: 'RESET', levelData: game.generate(d, level, classLevel), difficulty: d });
  };

  if (!state.finished) {
    const help: PuzzleHelp = {
      slot: helpSlot,
      onEasier: state.difficulty > 1 ? () => restart((state.difficulty - 1) as GameLevel) : undefined,
      onOther: onExit,
      onHint: () => track('hint_used', { gameId: game.id, task: state.roundIndex + 1 }),
    };
    const isBoard = round.answer === BOARD_DONE;
    const filled = isBoard ? boardFilled : Math.round((state.roundIndex / total) * 5);
    return (
      <div className="kids" data-game={game.id} style={frame}>
        <SkyScene />
        <div style={{ position: 'relative', zIndex: 1, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 640, margin: '0 auto', padding: '12px 16px 8px' }}>
          {/* угорі лише ✕ і 5 відміток прогресу */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CloseButton onClick={() => (state.roundIndex === 0 && state.mistakes === 0 ? onExit() : setLeaving(true))} />
            <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
              <FiveStars filled={filled} size={28} icon={icon} />
            </div>
            {DEV_HOST ? (
              <div style={{ display: 'flex', gap: 3 }}>
                {([1, 2, 3, 4] as GameLevel[]).filter((d) => d <= top).map((d) => (
                  <button key={d} onClick={() => dispatch({ type: 'RESET', levelData: game.generate(d, level, classLevel), difficulty: d })}
                    title={`Рівень ${d}`}
                    style={{ width: 22, height: 26, borderRadius: 8, border: 0, fontSize: 12, fontWeight: 900, cursor: 'pointer', background: state.difficulty === d ? '#F08A24' : '#fff', color: state.difficulty === d ? '#fff' : '#B07A3C', boxShadow: '0 2px 0 #F1E3CF' }}>
                    {d}
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ width: 52 }} />
            )}
          </div>
          <div className="g-body" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12, paddingBottom: 28 }}>
            <PreschoolProvider onBoardProgress={setBoardFilled} school={classLevel !== 'preschool'} young={young} reveal={roundMistakes >= 2}>
              <PuzzleHelpCtx.Provider value={help}>
                <GameComponent
                  key={`${state.epoch}-${round.id}`}
                  round={round}
                  roundIndex={state.roundIndex}
                  totalRounds={total}
                  disabled={state.answerState !== 'idle'}
                  answerState={state.answerState}
                  onAnswer={handleAnswer}
                  onMistake={handleMistake}
                />
              </PuzzleHelpCtx.Provider>
            </PreschoolProvider>
            {state.answerState === 'incorrect' && !explain && (
              <div role="status" style={{ flex: 'none', textAlign: 'center', fontFamily: 'var(--font-round)', fontWeight: 900, fontSize: 18, color: '#C2620A', animation: 'fadeInUp .25s ease both' }}>
                {encouragementFor(state.mistakes)}
              </div>
            )}
            <WhyCorner explain={explain} open={explainOpen} onOpen={openExplain} onClose={dismissExplain} mistakes={state.mistakes} />
          </div>
          <div ref={setHelpSlot} style={{ flex: 'none' }} />
        </div>
        {leaving && <ExitDialog onStay={() => setLeaving(false)} onLeave={onExit} />}
      </div>
    );
  }

  // ---- Екран результату ----
  const newUnlocked = unlockedAfter(state.difficulty, state.stars, prevUnlocked, top);
  const canPlayHarder = state.difficulty < top && newUnlocked > state.difficulty;
  const again = () => restart(state.difficulty);
  // ті самі 5 відміток, що вгорі гри: 3 → 5, 2 → 4, 1 → 3
  const five = state.stars === 3 ? 5 : state.stars === 2 ? 4 : 3;
  // ▶: спершу складніший рівень цієї гри, потім — наступна гра місця
  const next = canPlayHarder ? () => restart((state.difficulty + 1) as GameLevel) : onNext ?? again;
  const btn = { height: 96, borderRadius: 28, border: 0, background: '#fff', boxShadow: '0 5px 0 #F1E3CF', display: 'flex', flexDirection: 'column' as const, alignItems: 'center', justifyContent: 'center', gap: 2, fontSize: 36, cursor: 'pointer', fontFamily: 'var(--font-round)', fontWeight: 900, color: 'var(--c-ink)' };
  return (
    <div className="kids" style={frame}>
      <SkyScene />
      <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 640, margin: '0 auto', padding: '16px 16px 36px' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
          <FiveStars filled={five} size={46} icon={icon} />
          <PetFinish gameId={game.id} />
          {gained !== null && <SparkBar profileId={profileId} gained={gained} />}
          {prereqHint && !young && (
            <div style={{ background: '#fff', borderRadius: 18, padding: '12px 18px', fontWeight: 800, fontSize: 15, color: 'var(--c-mut)', textAlign: 'center', maxWidth: 320 }}>
              💡 {buildPrereqHintMessage(prereqHint.title)}
            </div>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr 1fr', gap: 12 }}>
          <button onClick={again} aria-label="Ще раз" style={btn}>↻<small style={{ fontSize: 13, color: 'var(--c-mut)' }}>ще раз</small></button>
          <button onClick={next} aria-label="Далі" style={{ ...btn, background: '#F08A24', boxShadow: '0 5px 0 #C2620A', color: '#fff' }}>▶<small style={{ fontSize: 13 }}>далі</small></button>
          <button onClick={onExit} aria-label="Додому" style={btn}>🏠<small style={{ fontSize: 13, color: 'var(--c-mut)' }}>назад</small></button>
        </div>
      </div>
    </div>
  );
}
