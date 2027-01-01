import { Joystick } from 'ecctrl/input';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BEATS, stepCount } from '../data/beats';
import { DISCIPLES, JESUS_LOOK } from '../data/disciples';
import { VERSES, speakerOf, verseText } from '../data/scripture';
import { beatOf, isEnding, stepOf } from '../game/machine';
import { pressAction, useGame, useStory } from '../game/store';
import { Icon, type UiIcon } from './Icon';
import { MapCard } from './MapCard';
import { Portrait } from './Portrait';
import { hush, localVoice, onVoices, readAloud } from './speech';

const hasTouch = () => navigator.maxTouchPoints > 0 || window.matchMedia('(any-pointer: coarse)').matches;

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
    </>
  );
}

function Corner() {
  const screen = useGame((s) => s.screen);
  const muted = useGame((s) => s.muted);
  const toggleMute = useGame((s) => s.toggleMute);
  const setScreen = useGame((s) => s.setScreen);
  return (
    <div className="corner">
      {screen !== 'title' && <RoundButton icon="home" label="Home" className="small" onClick={() => { hush(); setScreen('title'); }} />}
      <RoundButton icon={muted ? 'muted' : 'sound'} label={muted ? 'Sound on' : 'Sound off'} className="small" onClick={toggleMute} />
    </div>
  );
}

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
        {DISCIPLES.map((d) => (
          <button key={d.id} role="radio" aria-checked={d.playable && d.id === discipleId} disabled={!d.playable} className="hero" onClick={() => choose(d.id)}>
            <span className="face"><Portrait look={d.look} />{!d.playable && <i><Icon id="lock" /></i>}</span>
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
  const [touch] = useState(hasTouch);
  const playing = story.phase === 'play' && step !== undefined;
  const verse = story.phase === 'verse' ? story.verses[0] : undefined;

  if (playing && step.kind === 'map') return <MapCard />;
  const button = playing && (step.kind === 'act' || step.kind === 'tap');
  const ready = playing && (step.kind === 'tap' || (near !== null && story.acting === null));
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
      {button && (
        // Pointer-down, not click: Safari drops the click of a second finger while the first holds the joystick.
        <button className={`action ${ready ? 'ready' : ''}`} aria-label="Act" aria-disabled={!ready} onPointerDown={(e) => { e.preventDefault(); pressAction(); }}><Icon id={step.icon} /></button>
      )}
      {verse && <VerseCard key={verse} id={verse} onNext={() => send({ type: 'dismiss' })} />}
      {story.phase === 'beatDone' && (isEnding(story) ? <End /> : <Interlude />)}
    </>
  );
}

function VerseCard({ id, onNext }: { id: keyof typeof VERSES; onNext: () => void }) {
  const text = verseText(id);
  const speaker = speakerOf(id);
  const look = speaker === 'jesus' ? JESUS_LOOK : DISCIPLES.find((d) => d.id === speaker)?.look;
  const canRead = useSyncExternalStore(onVoices, () => localVoice() !== undefined);
  useEffect(() => hush, []);
  return (
    <section className="verse" role="dialog" aria-label={VERSES[id].label}>
      <div className="words">{look && <span className="face"><Portrait look={look} /></span>}<p>{text}</p></div>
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
  return (
    <main className="interlude end" aria-label="The end">
      <ol>{BEATS.map((b) => <li key={b.id} className="done"><Icon id={b.icon} /></li>)}</ol>
      <RoundButton icon="again" label="Play again" className="huge" onClick={() => setScreen('select')} />
    </main>
  );
}
