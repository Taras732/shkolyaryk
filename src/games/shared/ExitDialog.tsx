import { usePet } from '@/pets/pets';

/** Своє віконце виходу замість системного confirm (26.12): друг і дві великі кнопки. */
export default function ExitDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const pet = usePet();
  const btn = { width: '100%', minHeight: 64, borderRadius: 22, border: 0, cursor: 'pointer', fontFamily: 'var(--font-round)', fontWeight: 900, fontSize: 21 } as const;
  return (
    <div role="dialog" aria-modal="true" aria-label="Вийти з гри?"
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(60,40,20,.45)', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 340, background: '#FFF8EE', borderRadius: 34, padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <img src={pet.img} alt="" style={{ height: 130, objectFit: 'contain' }} />
        <div style={{ fontFamily: 'var(--font-round)', fontWeight: 900, fontSize: 24, color: 'var(--c-ink)', textAlign: 'center' }}>Граємо далі?</div>
        <button type="button" onClick={onStay} style={{ ...btn, background: '#F08A24', color: '#fff', boxShadow: '0 5px 0 #C2620A' }}>▶ Граю далі</button>
        <button type="button" onClick={onLeave} style={{ ...btn, background: '#fff', color: '#B07A3C', boxShadow: '0 5px 0 #F1E3CF' }}>Вийти</button>
      </div>
    </div>
  );
}
