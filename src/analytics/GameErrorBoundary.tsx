import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from './analytics';

interface Props { gameId: string; onExit: () => void; children: ReactNode }

/** Межа помилок навколо гри: збій однієї гри не дає білу сторінку й іде в аналітику. */
export default class GameErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError('js', error.message, error.stack ?? info.componentStack ?? undefined);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, textAlign: 'center', fontFamily: 'var(--font-round)', fontWeight: 800, color: 'var(--c-mut)', background: 'var(--c-bg)' }}>
        <div style={{ fontSize: 40 }}>🙈</div>
        Щось пішло не так у цій грі.
        <button className="g-btn soft" onClick={this.props.onExit}>Назад</button>
      </div>
    );
  }
}
