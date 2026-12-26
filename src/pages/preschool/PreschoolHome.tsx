import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useProfileStore } from '@/stores/useProfileStore';
import { getGame } from '@/games/registry';
import { resolvePlan } from '@/school/plan-resolve';
import { sayUk } from '@/games/shared/uk-audio';
import PetPuppet from '@/pets/PetPuppet';
import { petById } from '@/pets/pets';
import { usePetChoice } from '@/pets/state';
import SleepyBasket from '@/pets/SleepyBasket';
import PetPicker from '@/pets/PetPicker';
import { useWakePlay } from '@/pets/useWakePlay';
import { recLine, recommendPlace } from '@/pets/skills';
import { readLog } from '@/school/game-log';
import FriendTab from '@/pets/FriendTab';
import type { Face } from '@/pages/poc/Bunny';
import { placesFor } from './placesFor';
import { profileClass } from '@/games/registry';
import BottomNav from './BottomNav';
import SparkBar from '@/pets/SparkBar';

/**
 * Головна дошкілля (каркас P2-swipe, рішення 08.10.2026): угорі звірятко-друг,
 * «на сьогодні» трьома великими картинками, місця по 4 на сторінці зі свайпом,
 * нижнє меню. Без вертикального скролу.
 */
type Tab = 'home' | 'friend';
const PER_PAGE = 6;
const AVATAR: Record<string, string> = {
  rabbit: '/creatures/zodiac_rabbit_wood.png',
  tiger: '/creatures/zodiac_tiger_metal.png',
  dragon: '/creatures/zodiac_dragon_fire.png',
  horse: '/creatures/zodiac_horse_water.png',
  ox: '/creatures/zodiac_ox_earth.png',
  monkey: '/creatures/zodiac_monkey_fire.png',
};

export default function PreschoolHome() {
  const navigate = useNavigate();
  const { activeProfile, profiles } = useProfileStore();
  // ?tab=friend — прийшли кнопкою «Друг» з місця чи гри
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(window.location.search).get('tab') === 'friend' ? 'friend' : 'home'));
  const [page, setPage] = useState(0);
  const [face, setFace] = useState<Face>('smile');
  const [bounce, setBounce] = useState(0);
  const [x0, setX0] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const wakePlay = useWakePlay();
  const choice = usePetChoice(activeProfile?.id);
  if (!activeProfile) return null;

  const plan = resolvePlan(activeProfile).slice(0, 3);
  const school = profileClass(activeProfile) !== 'preschool';
  const PLACES = placesFor(activeProfile);
  const pages = Array.from({ length: Math.ceil(PLACES.length / PER_PAGE) }, (_, i) => PLACES.slice(i * PER_PAGE, i * PER_PAGE + PER_PAGE));
  // без імені: кличний відмінок («Маріє») автоматично не утворити
  // друг v2: не обрано → кошик світиться; обрано, але спить → «пограй, і прокинеться»
  // друг прокинувся → радить місце, де вміє найменше (тап по бульбашці веде туди)
  const rec = !school && choice.petId && choice.awake ? recommendPlace(readLog(activeProfile.id), petById(choice.petId).place) : null;
  const hello = !choice.petId ? 'Хтось тут спить! Обери свого друга.' : !choice.awake ? 'Шшш… друг спить. Пограй, і він прокинеться!' : rec ? recLine(rec) : `Привіт, ${activeProfile.nickname}! Пограємо?`;

  const poke = () => {
    if (!choice.petId) { setPicking(true); return; }
    if (!choice.awake) { wakePlay(); return; }
    setFace('happy');
    setBounce((b) => b + 1);
    if (rec) sayUk(`rec_${rec}`, hello);
    setTimeout(() => setFace('smile'), 1400);
  };

  const big = { fontFamily: 'var(--font-round)', fontWeight: 900 } as const;

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#FFF8EE', overflow: 'hidden' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '10px 16px 8px', maxWidth: 640, width: '100%', margin: '0 auto' }}>
        {tab === 'friend' ? (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center' }}><FriendTab /></div>
        ) : (
          <>
            {/* звірятко + привітання */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 92, flex: 'none' }}>
                {choice.petId && choice.awake
                  ? <PetPuppet pet={petById(choice.petId)} face={face} bounce={bounce} onZone={poke} />
                  : (
                    <button type="button" onClick={poke} aria-label={choice.petId ? 'Друг спить' : 'Обрати друга'} style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}>
                      <SleepyBasket pet={choice.petId ? petById(choice.petId) : undefined} size={92} glow={!choice.petId} />
                    </button>
                  )}
              </div>
              <button type="button" onClick={() => (rec ? navigate(`/place/${rec}`) : poke())}
                style={{ ...big, flex: 1, border: 0, textAlign: 'left', cursor: 'pointer', background: '#fff', borderRadius: 18, padding: '10px 12px', fontSize: 16, color: 'var(--c-ink)', boxShadow: '0 5px 0 #F1E3CF', position: 'relative' }}>
                {hello}{rec && <span style={{ marginLeft: 6, color: '#F08A24' }}>▶</span>}
              </button>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                {/* хто грає: аватарка дитини; кілька дітей — тап змінює, одна — просто показ */}
                <button onClick={profiles.length > 1 ? () => navigate('/onboarding?pick=1') : undefined} disabled={profiles.length < 2}
                  aria-label={profiles.length > 1 ? 'Змінити, хто грає' : activeProfile.nickname}
                  style={{ width: 46, height: 46, borderRadius: '50%', border: 0, padding: 2, background: '#fff', boxShadow: profiles.length > 1 ? '0 0 0 3px #F08A24, 0 4px 0 #F1E3CF' : '0 5px 0 #F1E3CF', cursor: profiles.length > 1 ? 'pointer' : 'default' }}>
                  <img src={AVATAR[activeProfile.avatar_id] ?? AVATAR.rabbit} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                </button>
                <button onClick={() => navigate('/hub?view=awards')} aria-label="Нагороди" style={{ ...big, border: 0, cursor: 'pointer', background: '#fff', borderRadius: 99, padding: '6px 10px', fontSize: 14, boxShadow: '0 5px 0 #F1E3CF' }}>🏆 {activeProfile.total_stars}</button>
              </div>
            </div>

            <div style={{ marginTop: 10 }}>
              <SparkBar key={activeProfile.id} profileId={activeProfile.id} />
            </div>

            {/* головна дія — одна велика «Грати»; поруч дві наступні гри плану */}
            <div style={{ display: 'grid', gridTemplateColumns: '2.1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 10, marginTop: 10, height: '22%', minHeight: 160, flex: 'none' }}>
              {plan.map((s, i) => {
                const g = getGame(s.gameId);
                const main = i === 0;
                return (
                  <motion.button key={s.gameId} whileTap={{ scale: 0.95 }} onClick={() => navigate(`/game/${s.gameId}`)} aria-label={main ? `Грати: ${g?.title}` : g?.title}
                    style={{ ...big, gridRow: main ? '1 / span 2' : undefined, border: 0, borderRadius: main ? 30 : 22, padding: main ? 12 : 4, cursor: 'pointer', minWidth: 0, minHeight: 0,
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
                      background: main ? 'linear-gradient(160deg,#FFB347,#F08A24)' : '#fff', boxShadow: main ? '0 7px 0 #C2620A' : '0 5px 0 #F1E3CF' }}>
                    <span style={{ flex: 1, minHeight: 0, width: '100%', display: 'grid', placeItems: 'center', background: '#fff', borderRadius: 20 }}>
                      {g?.image
                        ? <img src={g.image} alt="" draggable={false} style={{ maxWidth: '90%', maxHeight: main ? 100 : 56, objectFit: 'contain', mixBlendMode: 'multiply' }} />
                        : <span style={{ fontSize: main ? 72 : 36, lineHeight: 1.1 }}>{g?.icon ?? '⭐'}</span>}
                    </span>
                    {main && <span style={{ fontSize: 28, color: '#fff', lineHeight: 1 }}>▶ Грати</span>}
                    {main && <span style={{ fontSize: 14, color: '#fff', lineHeight: 1 }}>{g?.title}</span>}
                  </motion.button>
                );
              })}
            </div>

            {school && (
              <button type="button" onClick={() => navigate('/after-school')}
                style={{ ...big, marginTop: 10, border: 0, borderRadius: 20, background: '#fff', boxShadow: '0 5px 0 #F1E3CF', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, color: 'var(--c-ink)', cursor: 'pointer' }}>
                <span style={{ fontSize: 26 }}>🎒</span><span style={{ flex: 1, textAlign: 'left' }}>Після школи · 15 хв</span><span style={{ color: '#F08A24' }}>▶</span>
              </button>
            )}

            {/* місця: по 6 */}
            <div
              style={{ flex: 1, minHeight: 0, overflow: 'hidden', marginTop: 10, touchAction: 'pan-y' }}
              onPointerDown={(e) => setX0(e.clientX)}
              onPointerUp={(e) => {
                if (x0 === null) return;
                const dx = e.clientX - x0;
                setX0(null);
                if (Math.abs(dx) > 40) setPage((p) => Math.max(0, Math.min(pages.length - 1, p + (dx < 0 ? 1 : -1))));
              }}
            >
              <div style={{ display: 'flex', height: '100%', transform: `translateX(${-page * 100}%)`, transition: 'transform .35s cubic-bezier(.3,.7,.3,1)' }}>
                {pages.map((pg, i) => (
                  <div key={i} style={{ flex: 'none', width: '100%', height: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'repeat(3, minmax(0, 1fr))', gap: 10, paddingRight: 1, paddingBottom: 6 }}>
                    {pg.map((p) => (
                      <motion.button key={p.id} whileTap={{ scale: 0.95 }}
                        onClick={() => navigate(`/place/${p.id}`)}
                        style={{ border: 0, borderRadius: 26, background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, padding: 8, cursor: 'pointer', boxShadow: '0 5px 0 #F1E3CF', minHeight: 0 }}>
                        {p.image
                          ? <img src={p.image} alt="" draggable={false} style={{ width: '80%', flex: 1, minHeight: 0, objectFit: 'contain', mixBlendMode: 'multiply', borderRadius: 16 }} />
                          : <span style={{ fontSize: 56, flex: 1, display: 'grid', placeItems: 'center' }}>{p.emoji}</span>}
                        <span style={{ ...big, fontSize: 14, color: 'var(--c-ink)', opacity: 0.7 }}>{p.title}</span>
                      </motion.button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, paddingTop: 8 }}>
              {pages.length > 1 && pages.map((_, i) => (
                <button key={i} onClick={() => setPage(i)} aria-label={`Сторінка ${i + 1}`}
                  style={{ width: i === page ? 24 : 10, height: 10, borderRadius: 9, border: 0, padding: 0, background: i === page ? '#F08A24' : '#EED9BF', cursor: 'pointer', transition: 'width .2s' }} />
              ))}
            </div>
          </>
        )}
      </div>

      {picking && <PetPicker profileId={activeProfile.id} onDone={() => setPicking(false)} />}
      <BottomNav active={tab} onHome={() => setTab('home')} onFriend={() => setTab('friend')} />
    </div>
  );
}
