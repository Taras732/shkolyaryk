import { loadSparks, STICKER_SETS } from './sparks';

/** Альбом наліпок: зібрані — кольорові, решта — силуети. */
export default function StickerBook({ profileId }: { profileId: string }) {
  const have = new Set(loadSparks(profileId).stickers);
  return (
    <>
      {STICKER_SETS.map((set) => (
        <div key={set.id} style={{ background: '#fff', borderRadius: 24, padding: 14, boxShadow: '0 5px 0 #F1E3CF' }}>
          <div style={{ fontFamily: 'var(--font-round)', fontWeight: 900, fontSize: 18, color: '#8a6a4a', marginBottom: 8 }}>
            {set.title} · {set.items.filter((i) => have.has(i)).length}/{set.items.length}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8 }}>
            {set.items.map((i) => (
              <div key={i} style={{ aspectRatio: '1', borderRadius: 16, background: have.has(i) ? '#FFF1DD' : '#F3EADC', display: 'grid', placeItems: 'center', fontSize: 40 }}>
                <span style={{ filter: have.has(i) ? undefined : 'brightness(0) opacity(.16)' }}>{i}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
