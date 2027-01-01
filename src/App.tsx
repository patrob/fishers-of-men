import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { loadTone, startSound } from './audio/sound';
import { warn } from './game/log';
import { listenToKeys } from './game/runtime';
import { pressKey, useGame } from './game/store';
import { FpsBadge, GameCanvas } from './scene/GameCanvas';
import { Icon } from './ui/Icon';
import { Overlay } from './ui/Overlay';

/** If something breaks, offer one big "again" button instead of a blank page. Progress is saved. */
const Oops = () => <div className="oops"><button className="round huge" aria-label="Reload" onClick={() => location.reload()}><Icon id="again" /></button></div>;

class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  override componentDidCatch(error: Error, _info: ErrorInfo) { warn('RENDER', error); }
  override render() { return this.state.broken ? <Oops /> : this.props.children; }
}

export function App() {
  const [lost, setLost] = useState(false);
  useEffect(() => listenToKeys({ action: pressKey, map: () => useGame.getState().togglePanel('map'), log: () => useGame.getState().togglePanel('log') }), []);
  useEffect(() => {
    const early = setTimeout(() => void loadTone().catch((error: unknown) => warn('AUDIO_LOAD', error)), 1500);
    const go = () => void startSound();
    window.addEventListener('pointerup', go);
    window.addEventListener('keydown', go);
    return () => {
      clearTimeout(early);
      window.removeEventListener('pointerup', go);
      window.removeEventListener('keydown', go);
    };
  }, []);
  if (lost) return <Oops />;
  return (
    <Guard>
      <div className="stage"><GameCanvas onLost={() => setLost(true)} /></div>
      <div className="ui"><Overlay /></div>
      <FpsBadge />
    </Guard>
  );
}
