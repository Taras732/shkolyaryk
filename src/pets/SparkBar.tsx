import { useState } from 'react';
import { motion } from 'motion/react';
import { sfx } from '@/utils/sfx';
import { giftChoices, giftsPending, loadSparks, PER_GIFT, saveSparks, takeSticker, toNextGift } from './sparks';

/** Смуга іскор із подарунком: на головній і на фініші гри. Подарунок — дитина обирає одну з двох наліпок. */
export default function SparkBar({ profileId, gained }: { profileId: string; gained?: number }) {
  const [state, setState] = useState(() => loadSparks(profileId));
  const [choices, setChoices] = useState<string[] | null>(null);
  const pending = giftsPending(state);
  const filled = pending > 0 ? PER_GIFT : toNextGift(state);
  const big = { fontFamily: 'var(--font-round)', fontWeight: 900 } as const;

  const pick = (sticker: string) => {
    const next = takeSticker(state, sticker);
    saveSparks(profileId, next);
    setState(next);
    setChoices(null);
    sfx('win');
  };

  return (
    <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, background: '#fff', borderRadius: 99, padding: '6px 8px 6px 14px', boxShadow: '0 5px 0 #F1E3CF' }}>
      <span style={{ ...big, fontSize: 17, color: '#C2620A', whiteSpace: 'nowrap' }}>✨ {gained ? `+${gained}` : state.total}</span>
      <div role="progressbar" aria-label="До подарунка" aria-valuenow={filled} aria-valuemin={0} aria-valuemax={PER_GIFT}
        style={{ flex: 1, height: 16, borderRadius: 99, background: '#F7EBDA', overflow: 'hidden' }}>
        <div style={{ width: `${(filled / PER_GIFT) * 100}%`, height: '100%', borderRadius: 99, background: '#F7B731', transition: 'width .6s ease' }} />
      </div>
      <motion.button type="button" aria-label={pending > 0 ? 'Відкрити подарунок' : 'Подарунок ще попереду'} disabled={pending === 0}
        onClick={() => { sfx('correct'); setChoices(giftChoices(state)); }}
        animate={pending > 0 ? { rotate: [0, -10, 10, -6, 6, 0] } : { rotate: 0 }} transition={pending > 0 ? { duration: 1, repeat: Infinity, repeatDelay: 1 } : undefined}
        style={{ border: 0, width: 56, height: 56, borderRadius: '50%', fontSize: 30, background: pending > 0 ? '#FFE7CF' : 'transparent', opacity: pending > 0 ? 1 : 0.45, cursor: pending > 0 ? 'pointer' : 'default', padding: 0 }}>
        🎁
      </motion.button>
      {choices && (
        <div role="dialog" aria-label="Подарунок" style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(60,40,20,.5)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <div style={{ background: '#FFF8EE', borderRadius: 32, padding: 24, width: '100%', maxWidth: 460, textAlign: 'center' }}>
            <div style={{ ...big, fontSize: 26, color: 'var(--c-ink)', marginBottom: 18 }}>Обери наліпку!</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {choices.map((c) => (
                <motion.button key={c} type="button" whileTap={{ scale: 0.9 }} onClick={() => pick(c)}
                  style={{ border: 0, borderRadius: 28, background: '#fff', boxShadow: '0 6px 0 #F1E3CF', height: 180, fontSize: 96, cursor: 'pointer' }}>
                  {c}
                </motion.button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
