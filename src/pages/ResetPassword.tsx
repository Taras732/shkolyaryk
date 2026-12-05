import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Екран нового пароля: сюди веде посилання з листа «Забули пароль?».
 * Supabase сам читає токен із посилання й відкриває тимчасову сесію.
 */
const big = { fontFamily: 'var(--font-round)', fontWeight: 900 } as const;

export default function ResetPassword() {
  const navigate = useNavigate();
  const { session, loading, error, updatePassword } = useAuthStore();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [done, setDone] = useState(false);
  const mismatch = pw2.length > 0 && pw !== pw2;
  const ok = pw.length >= 6 && pw === pw2;

  return (
    <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'linear-gradient(180deg, #BFE3FF 0%, #F3EEFF 100%)' }}>
      <div style={{ background: '#fff', borderRadius: 24, boxShadow: 'var(--c-shadow)', padding: 18, width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ ...big, fontSize: 22, color: 'var(--c-ink)', textAlign: 'center' }}>Новий пароль</div>
        {done ? (
          <>
            <div style={{ ...big, fontSize: 14, color: 'var(--c-ink)', textAlign: 'center' }}>Готово! Пароль змінено.</div>
            <button onClick={() => navigate('/', { replace: true })} style={{ ...big, border: 0, borderRadius: 20, padding: '15px 0', fontSize: 18, background: 'var(--c-primary)', color: '#fff', cursor: 'pointer', minHeight: 48 }}>Далі</button>
          </>
        ) : !session && loading ? (
          <div style={{ ...big, fontSize: 14, color: 'var(--c-mut)', textAlign: 'center' }}>Зачекайте…</div>
        ) : !session ? (
          <>
            <div style={{ ...big, fontSize: 14, color: 'var(--c-ink)', textAlign: 'center', lineHeight: 1.4 }}>
              Посилання застаріло або вже використане. Запросіть новий лист на екрані входу.
            </div>
            <button onClick={() => navigate('/?sheet=mail', { replace: true })} style={{ ...big, border: 0, borderRadius: 20, padding: '15px 0', fontSize: 16, background: 'var(--c-primary)', color: '#fff', cursor: 'pointer', minHeight: 48 }}>До входу</button>
          </>
        ) : (
          <>
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Новий пароль (від 6 символів)" autoComplete="new-password"
              style={{ ...big, fontSize: 16, border: 0, borderRadius: 16, background: 'var(--c-bg)', padding: '13px 16px', color: 'var(--c-ink)', outline: 'none' }} />
            <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Ще раз той самий пароль" autoComplete="new-password"
              style={{ ...big, fontSize: 16, border: 0, borderRadius: 16, background: 'var(--c-bg)', padding: '13px 16px', color: 'var(--c-ink)', outline: 'none' }} />
            {mismatch && <div style={{ ...big, fontSize: 13, color: '#B04A6A', textAlign: 'center' }}>Паролі не збігаються.</div>}
            {error && <div style={{ ...big, fontSize: 13, color: '#B04A6A', textAlign: 'center' }}>{error}</div>}
            <button disabled={!ok || loading} onClick={async () => { if (await updatePassword(pw)) setDone(true); }}
              style={{ ...big, border: 0, borderRadius: 20, padding: '15px 0', fontSize: 18, background: 'var(--c-primary)', color: '#fff', cursor: 'pointer', minHeight: 48, opacity: ok ? 1 : 0.5 }}>
              {loading ? 'Зачекайте…' : 'Зберегти'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
