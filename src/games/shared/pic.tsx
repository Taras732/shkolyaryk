import type { CSSProperties } from 'react';

/** У словниках гри «мак» записано як 🌺 (це гібіскус; емодзі маку немає). Тут його малюємо як мак. */
const HIBISCUS = '🌺';

export function Poppy({ size }: { size: number }) {
  const petal = (a: number) => <ellipse key={a} cx="32" cy="17" rx="14" ry="15" fill="#E5322D" transform={`rotate(${a} 32 32)`} />;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="мак" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
      {[0, 90, 180, 270].map(petal)}
      <circle cx="32" cy="32" r="9" fill="#2B2B2B" />
      <circle cx="32" cy="32" r="13" fill="none" stroke="#2B2B2B" strokeWidth="1.5" strokeDasharray="1.5 3" />
    </svg>
  );
}

/** Картинка-емодзі слова: усе як є, крім маку. */
export function Pic({ e, size, style }: { e: string; size: number; style?: CSSProperties }) {
  if (e === HIBISCUS) return <Poppy size={Math.round(size * 0.95)} />;
  return <span style={{ fontSize: size, lineHeight: 1, ...style }}>{e}</span>;
}
