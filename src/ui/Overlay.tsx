import { Joystick } from 'ecctrl/input';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BEATS, stepCount } from '../data/beats';
import { DISCIPLES } from '../data/disciples';
import { VERSES, speakerOf, verseText } from '../data/scripture';
import { beatOf, isEnding, stepOf } from '../game/machine';
import { player, requestJump, setSprint } from '../game/runtime';
import { hasTouch, useSettings } from '../game/settings';
import { pressAction, useGame, useStory } from '../game/store';
import { Icon, type UiIcon } from './Icon';
import { MapCard } from './MapCard';
import { Portrait } from './Portrait';
import { Panel } from './Panel';
import { hush, localVoice, onVoices, readAloud } from './speech';

// After a tap or click a button gives up focus, so Space goes back to meaning "act".
function RoundButton({ icon, label, onClick, className = '' }: { icon: UiIcon; label: string; onClick: () => void; className?: string }) {
  return <button className={`round ${className}`} aria-label={label} onClick={(e) => { if (e.detail > 0) e.currentTarget.blur(); onClick(); }}><Icon id={icon} /></button>;
}

export function Overlay() {
  const screen = useGame((s) => s.screen);
  return (
    <>
      {screen === 'title' && <Title />}
      {screen === 'select' && <Select />}
      {screen === 'play' && <Play />}
      <Corner />
      <Caught />
    </>
  );
}

function Corner() {
  const screen = useGame((s) => s.screen);
  const muted = useGame((s) => s.muted);
  const toggleMute = useGame((s) => s.toggleMute);
  const setScreen = useGame((s) => s.setScreen);
  const togglePanel = useGame((s) => s.togglePanel);
  const { quality, cycleQuality } = useSettings();
  return (
    <div className="corner">
      {screen === 'play' && <RoundButton icon="map" label="Town map" className="small" onClick={() => togglePanel('map')} />}
      {screen === 'play' && <RoundButton icon="log" label="Mission log" className="small" onClick={() => togglePanel('log')} />}
      <RoundButton icon={quality} label={`Picture quality: ${quality}`} className="small" onClick={cycleQuality} />
      {screen !== 'title' && <RoundButton icon="home" label="Home" className="small" onClick={() => { hush(); setScreen('title'); }} />}
      <RoundButton icon={muted ? 'muted' : 'sound'} label={muted ? 'Sound on' : 'Sound off'} className="small" onClick={toggleMute} />
    </div>
  );
}

/** A short fade to dark when a guard sends Peter back. Nobody is hurt: he starts the walk again. */
function Caught() {
  const caught = useGame((s) => s.caught);
  return caught > 0 ? <div key={caught} className="caught" role="status" aria-label="Seen. Try again."><Icon id="eye" /></div> : null;
}

/** While guards are about: an eye that fills as they notice, and a hood when the crowd hides you. */
function Sight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const el = ref.current;
      if (el) {
        el.style.setProperty('--seen', player.seen.toFixed(2));
        el.dataset['state'] = player.seen > 0.02 ? 'seen' : player.blended ? 'hidden' : 'open';
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div ref={ref} className="sight" data-state="open"><Icon id="eye" /><Icon id="hide" /></div>;
}

/** Touch buttons for running and jumping. Jump climbs when there is a wall ahead. */
function Moves() {
  const [fast, setFast] = useState(false);
  useEffect(() => {
    setSprint(fast);
    return () => setSprint(false);
  }, [fast]);
  return (
    <div className="moves">
      <button className={`round small ${fast ? 'on' : ''}`} aria-label="Run" aria-pressed={fast} onPointerDown={(e) => { e.preventDefault(); setFast(!fast); }}><Icon id="run" /></button>
      <button className="round small" aria-label="Jump or climb" onPointerDown={(e) => { e.preventDefault(); requestJump(); }}><Icon id="jump" /></button>
    </div>
  );
}

const Key = ({ keys, icon }: { keys: string; icon: UiIcon }) => <span><kbd className="wide">{keys}</kbd><i><Icon id={icon} /></i></span>;

function Title() {
  const setScreen = useGame((s) => s.setScreen);
  return (
    <main className="title">
      <h1><span>Fishers</span> <small>of</small> <span>Men</span></h1>
      <RoundButton icon="play" label="Play" className="huge" onClick={() => setScreen('select')} />
    </main>
  );
}

function Select() {
  const { discipleId, choose, playBeat, progress } = useGame();
  return (
    <main className="select">
      <div className="cast" role="radiogroup" aria-label="Choose a disciple">
        {DISCIPLES.map((d, i) => (
          <button key={d.id} role="radio" aria-checked={d.playable && d.id === discipleId} disabled={!d.playable} className="hero" onClick={() => choose(d.id)}>
            <span className="face"><Portrait index={i} />{!d.playable && <i><Icon id="lock" /></i>}</span>
            <b>{d.name}</b>
          </button>
        ))}
      </div>
      <nav className="chapters" aria-label="Chapters">
        {BEATS.map((b, i) => (
          <button key={b.id} className={`chapter ${i === progress.resume ? 'here' : ''}`} disabled={i > progress.furthest} aria-label={`${i + 1}. ${b.title}`} onClick={() => playBeat(i)}><Icon id={i > progress.furthest ? 'lock' : b.icon} /></button>
        ))}
      </nav>
      <RoundButton icon="play" label="Start" className="huge" onClick={() => playBeat(progress.resume)} />
    </main>
  );
}

function Play() {
  const story = useStory();
  const near = useGame((s) => s.near);
  const send = useGame((s) => s.send);
  const step = stepOf(story);
  const panel = useGame((s) => s.panel);
  const [touch] = useState(hasTouch);
  const playing = story.phase === 'play' && step !== undefined;
  const verse = story.phase === 'verse' ? story.verses[0] : undefined;

  if (playing && step.kind === 'map') return <MapCard />;
  const button = playing && (step.kind === 'act' || step.kind === 'tap');
  const ready = playing && (step.kind === 'tap' || (near !== null && story.acting === null));
  const walking = beatOf(story).travel === 'walk';
  const worth = step?.worth ?? 1;
  return (
    <>
      {playing && (
        <div className="goal" role="status" aria-label={`${beatOf(story).title}: ${step.id} ${story.done.length * worth} of ${stepCount(step) * worth}`}>
          <span className="what"><Icon id={step.icon} /></span>
          {stepCount(step) > 1 && (
            <span className="pips">
              {Array.from({ length: stepCount(step) * worth }, (_, i) => <i key={i} className={i < story.done.length * worth ? 'on' : ''}>{i < story.done.length * worth && <Icon id={step.pip ?? step.icon} />}</i>)}
            </span>
          )}
        </div>
      )}
      {playing && touch && <div className="stick"><Joystick joystickMaxRadius={58} joystickWrapperStyle={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} joystickBaseStyle={{ width: 132, height: 132, background: 'rgba(20,38,77,.38)', border: '4px solid rgba(251,241,220,.85)' }} joystickKnobStyle={{ width: 66, height: 66, background: '#fbf1dc' }} /></div>}
      {playing && !touch && story.beat === 0 && story.step === 0 && story.done.length === 0 && <div className="keys" aria-label="Arrow keys to move, space to act"><kbd>↑</kbd><span><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></span></div>}
      {playing && !touch && walking && (step.sweep || step.patrols) && <div className="tips" aria-label="Space to jump or climb, Shift to run, M for the map"><Key keys="Space" icon="climb" /><Key keys="Shift" icon="run" /><Key keys="M" icon="map" /></div>}
      {playing && touch && walking && <Moves />}
      {playing && step.patrols && <Sight />}
      {button && (
        // Pointer-down, not click: Safari drops the click of a second finger while the first holds the joystick.
        <button className={`action ${ready ? 'ready' : ''}`} aria-label="Act" aria-disabled={!ready} onPointerDown={(e) => { e.preventDefault(); pressAction(); }}><Icon id={step.icon} /></button>
      )}
      {playing && panel && <Panel kind={panel} />}
      {verse && <VerseCard key={verse} id={verse} onNext={() => send({ type: 'dismiss' })} />}
      {story.phase === 'beatDone' && (isEnding(story) ? <End /> : <Interlude />)}
    </>
  );
}

function VerseCard({ id, onNext }: { id: keyof typeof VERSES; onNext: () => void }) {
  const text = verseText(id);
  const speaker = speakerOf(id);
  const face = speaker === 'jesus' ? DISCIPLES.length : DISCIPLES.findIndex((d) => d.id === speaker);
  const canRead = useSyncExternalStore(onVoices, () => localVoice() !== undefined);
  useEffect(() => hush, []);
  return (
    <section className="verse" role="dialog" aria-label={VERSES[id].label}>
      <div className="words">{face >= 0 && <span className="face"><Portrait index={face} /></span>}<p>{text}</p></div>
      <footer>
        <cite>{VERSES[id].label}</cite>
        {canRead && <RoundButton icon="speaker" label="Read aloud" className="small ink" onClick={() => readAloud(text)} />}
        <RoundButton icon="play" label="Continue" className="next" onClick={onNext} />
      </footer>
    </section>
  );
}

function Interlude() {
  const story = useStory();
  const send = useGame((s) => s.send);
  return (
    <section className="interlude" role="dialog" aria-label="Chapter complete">
      <ol>
        {BEATS.map((b, i) => <li key={b.id} className={i <= story.beat ? 'done' : i === story.beat + 1 ? 'up' : ''}><Icon id={b.icon} /></li>)}
      </ol>
      <h2>{BEATS[story.beat + 1]?.title}</h2>
      <RoundButton icon="play" label="Next" className="huge" onClick={() => send({ type: 'next' })} />
    </section>
  );
}

function End() {
  const setScreen = useGame((s) => s.setScreen);
  // Give the mouse pointer back.
  useEffect(() => { if (document.pointerLockElement) document.exitPointerLock(); }, []);
  return (
    <main className="interlude end" aria-label="The end">
      <ol>{BEATS.map((b) => <li key={b.id} className="done"><Icon id={b.icon} /></li>)}</ol>
      <RoundButton icon="again" label="Play again" className="huge" onClick={() => setScreen('select')} />
    </main>
  );
}
