import { useEffect, useRef, useState } from 'react';
import type { DeleteOutcome } from '@/stores/useProfileStore';

export interface ChildToDelete {
  id: string;
  name: string;
  stars: number;
  games: number;
}

/** Скільки тримаємо батьків у вікні, якщо сервер мовчить: з пристрою вже стерто, решта дійде сама. */
const WAIT_MS = 10_000;
/** «Видаляємо» видно щонайменше стільки: інакше другий дотик поспіль влучив би в «Добре». */
const SHOW_MS = 700;

/** Вікно щойно зʼявилось під пальцем: другий дотик по смітнику не має влучити в «Так, видалити». */
export function useArmed(open: boolean): boolean {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setArmed(true), 400);
    return () => {
      clearTimeout(t);
      setArmed(false);
    };
  }, [open]);
  return armed;
}

const TITLE: Record<'busy' | DeleteOutcome, string> = {
  busy: 'Видаляємо…',
  done: 'Видалено',
  later: 'Видалено на цьому пристрої, решту зітремо, коли зʼявиться інтернет',
  stuck: 'Не вдалося стерти все з цього пристрою',
};

interface Props {
  child: ChildToDelete;
  hasOthers: boolean;
  hasAccount: boolean;
  onDelete: (id: string) => Promise<DeleteOutcome>;
  onClose: () => void;
}

export default function DeleteChildDialog({ child, hasOthers, hasAccount, onDelete, onClose }: Props) {
  const [step, setStep] = useState<'ask' | 'busy' | DeleteOutcome>('ask');
  const started = useRef(false);
  const armed = useArmed(true);

  const run = async () => {
    if (started.current) return;
    started.current = true;
    setStep('busy');
    const slow = setTimeout(() => setStep(hasAccount ? 'later' : 'done'), WAIT_MS);
    const [outcome] = await Promise.all([
      onDelete(child.id).catch((): DeleteOutcome => 'stuck'),
      new Promise((r) => setTimeout(r, SHOW_MS)),
    ]);
    clearTimeout(slow);
    setStep(outcome);
  };

  return (
    <div className="pd-dialog-back">
      <div className="card-clay pd-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-child-title" style={{ pointerEvents: armed ? undefined : 'none' }}>
        {step === 'ask' ? (
          <>
            <h3 id="delete-child-title" className="pd-dialog-title">Видалити профіль «{child.name}»?</h3>
            <p>Зникне назавжди:</p>
            <ul>
              <li>{child.stars || child.games ? `зірки (${child.stars}) і пройдені ігри (${child.games})` : 'зірки й пройдені ігри'}</li>
              <li>друг-звірятко з речами, альбом і розмальовки</li>
              <li>вивчені слова, букви й таблиця множення</li>
              <li>план дня, журнал занять і звіти</li>
            </ul>
            <p><b>Повернути це не можна.</b> Нова дитина з тим самим іменем почне з нуля.</p>
            {hasOthers && <p>Інших дітей це не зачепить.</p>}
            <div className="pd-dialog-buttons">
              <button className="btn-clay pd-dialog-no" onClick={onClose}>Ні</button>
              <button className="btn-clay secondary" onClick={() => void run()}>Так, видалити</button>
            </div>
          </>
        ) : (
          <>
            <div role="status">
              <h3 id="delete-child-title" className="pd-dialog-title">{TITLE[step]}</h3>
              {step === 'busy' && hasAccount && <p>Стираємо тут і на наших серверах.</p>}
              {step === 'done' && (
                <p>
                  Даних профілю «{child.name}» більше немає.
                  {hasAccount && ' Інші ваші пристрої зітруть їх у себе, коли вийдуть у мережу.'}
                </p>
              )}
              {step === 'later' && <p>Робити нічого не треба. Відкрийте застосунок з інтернетом на цьому пристрої, і він дотре решту сам.</p>}
              {step === 'stuck' && <p>Закрийте застосунок і відкрийте його ще раз. Якщо профіль «{child.name}» знову в списку, видаліть його повторно.</p>}
            </div>
            <div className="pd-dialog-buttons">
              <button className="btn-clay" onClick={onClose} disabled={step === 'busy'}>{step === 'busy' ? 'Зачекайте' : 'Добре'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
