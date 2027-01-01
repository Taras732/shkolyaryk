import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { placesFor } from '@/pages/preschool/placesFor';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import { getGame, profileLevel, profileClass } from '@/games/registry';
import { nextGame, quickExits } from '@/games/quick-exits';
import GameShell from '@/games/GameShell';
import GameErrorBoundary from '@/analytics/GameErrorBoundary';

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        textAlign: 'center',
        padding: 24,
        fontFamily: 'var(--font-round)',
        fontWeight: 800,
        color: 'var(--c-mut)',
        background: 'var(--c-bg)',
      }}
    >
      {children}
    </div>
  );
}

export default function GamePlayer() {
  const navigate = useNavigate();
  const { id: gameId } = useParams<{ id: string }>();
  const [search] = useSearchParams();
  const { user } = useAuthStore();
  const { activeProfile, loadProfiles } = useProfileStore();

  useEffect(() => {
    if (!activeProfile) loadProfiles(user?.id);
  }, [activeProfile, user, loadProfiles]);

  const game = gameId ? getGame(gameId) : undefined;

  if (!activeProfile) return <Centered>Завантаження…</Centered>;
  if (!game) {
    return (
      <Centered>
        <div>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🤔</div>
          Такої гри немає.
          <br />
          <button className="g-btn soft" style={{ marginTop: 16 }} onClick={() => navigate('/hub')}>
            До ігор
          </button>
        </div>
      </Centered>
    );
  }

  // назад — у місце, звідки прийшли (?from=), інакше — у місце, де ця гра живе
  const places = placesFor(activeProfile);
  const from = search.get('from');
  const place = places.find((p) => p.id === from) ?? (from ? undefined : places.find((p) => p.games.includes(game.id) || p.en?.includes(game.id)));
  // англійська стежка місця — окремий список; «далі» і «назад» лишаються в тій самій мові
  const isEn = !!place?.en?.includes(game.id);
  const list = place ? (isEn ? place.en! : place.games) : [];
  const next = () => nextGame(list, game.id, quickExits(activeProfile.id));

  const exit = () => navigate(place ? `/place/${place.id}${isEn ? '?lang=en' : ''}` : '/hub');

  return (
    <GameErrorBoundary key={game.id} gameId={game.id} onExit={exit}>
    <GameShell
      key={game.id}
      game={game}
      level={profileLevel(activeProfile)}
      classLevel={profileClass(activeProfile)}
      profileId={activeProfile.id}
      onExit={exit}
      onNext={next() ? () => navigate(`/game/${next()}?from=${place!.id}`) : undefined}
    />
    </GameErrorBoundary>
  );
}
