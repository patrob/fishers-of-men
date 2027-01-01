// What M and J open: a hand-drawn town plan, and the list of this chapter's tasks.
import { useEffect, useRef, type ReactNode } from 'react';
import type { BeatId } from '../data/beats';
import { CAESAREA, JERUSALEM, type Town } from '../data/towns';
import { beatOf, liveTargets, stepOf } from '../game/machine';
import { player } from '../game/runtime';
import { useGame, useStory } from '../game/store';
import { Icon } from './Icon';

interface Plan { town: Town; name: string; box: readonly [x: number, z: number, w: number, d: number]; extra?: ReactNode; places: ReadonlyArray<readonly [name: string, x: number, z: number]> }
const PLANS: Partial<Record<BeatId, Plan>> = {
  pentecost: { town: JERUSALEM, name: 'Jerusalem', box: [-54, -46, 108, 76], places: [['Upper room', 0, -4], ['Pool', 4.6, 7.4], ['To the Temple', 26, -43.4]], extra: <><rect x="-6" y="-12.5" width="12" height="7" fill="#c98f4e" stroke="#6b4526" strokeWidth=".35" /><circle cx="4.6" cy="3.6" r="1.9" fill="#6fa9ac" stroke="#6b4526" strokeWidth=".3" /></> },
  church: { town: CAESAREA, name: 'Caesarea', box: [-40, -32, 72, 62], places: [['Harbour', -27, 0], ['House church', 0, -4.2]], extra: <><path d="M-60-60H-14.800V60H-60Z" fill="#8fbcbc" /><path d="M-35-14q2-1.500 4 0t4 0M-28 8q2-1.500 4 0t4 0M-38 16q2-1.500 4 0t4 0" stroke="#5f9698" strokeWidth=".5" fill="none" /><rect x="-5.2" y="-12.4" width="10.4" height="6.400" fill="#c98f4e" stroke="#6b4526" strokeWidth=".35" /></> },
};
PLANS.prison = { ...PLANS.pentecost!, places: [['Prison', -41, -9], ['House of Mary', -25.2, 13.6], ['Upper room', 0, -4]] };

const pin = (x: number, z: number, key: string | number) => <path key={key} transform={`translate(${x} ${z})`} d="M0 0C-1.600-2.600-2.700-3.600-2.700-5.200a2.700 2.700 0 0 1 5.400 0C2.700-3.600 1.600-2.600 0 0Z" fill="#b23a1e" stroke="#fff3d6" strokeWidth=".45" />;

function TownPlan({ plan }: { plan: Plan }) {
  const story = useStory();
  const surveyed = useGame((s) => s.surveyed);
  const step = stepOf(story);
  // Peter lives in Jerusalem by the prison chapter, so he knows the streets.
  const known = surveyed || !beatOf(story).steps.some((s) => s.sweep);
  const me = useRef<SVGGElement>(null);
  const clear = useRef<SVGCircleElement>(null);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      me.current?.setAttribute('transform', `translate(${player.x.toFixed(2)} ${player.z.toFixed(2)}) rotate(${(180 - (player.heading * 180) / Math.PI).toFixed(1)})`);
      clear.current?.setAttribute('cx', player.x.toFixed(1));
      clear.current?.setAttribute('cy', player.z.toFixed(1));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  const { town: { houses, tower: t }, box } = plan;
  return (
    <svg className="plan" viewBox={box.join(' ')} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${plan.name}${known ? '' : ', mostly unexplored'}`}>
      <defs>
        <radialGradient id="edge"><stop offset=".55" stopColor="#000" /><stop offset="1" stopColor="#fff" /></radialGradient>
        <mask id="fog"><rect x="-90" y="-90" width="180" height="180" fill="#fff" /><circle ref={clear} r="17" fill="url(#edge)" /></mask>
      </defs>
      <rect x="-90" y="-90" width="180" height="180" fill="#ecd9ae" />
      {plan.extra}
      {houses.map((h) => (
        <g key={`${h.x},${h.z}`} stroke="#7d5733" strokeWidth=".3">
          <rect x={h.x - h.w / 2 + 0.4} y={h.z - h.d / 2 + 0.5} width={h.w} height={h.d} fill="#a88355" stroke="none" opacity=".5" />
          <rect x={h.x - h.w / 2} y={h.z - h.d / 2} width={h.w} height={h.d} fill={h.h > 4.6 ? '#f7ead0' : '#eedcb6'} />
          {h.upper && <rect x={h.upper.x - h.upper.w / 2} y={h.upper.z - h.upper.d / 2} width={h.upper.w} height={h.upper.d} fill="#fff6e2" />}
          {h.dome && <circle cx={h.x} cy={h.z} r={h.w * 0.3} fill="#fff6e2" />}
        </g>
      ))}
      <g stroke="#6b4526" strokeWidth=".4"><rect x={t.x - t.w / 2} y={t.z - t.w / 2} width={t.w} height={t.w} fill="#d9a441" /><path d={`M${t.x - t.w / 2} ${t.z - t.w / 2}l${t.w} ${t.w}m0 ${-t.w}l${-t.w} ${t.w}`} /></g>
      {step?.patrols?.map((p, i) => <polyline key={i} points={p.path.map((v) => v.join(',')).join(' ')} fill="none" stroke="#b23a1e" strokeWidth="1" strokeLinecap="round" strokeDasharray=".1 1.900" />)}
      {plan.places.map(([name, x, z]) => <text key={name} x={x} y={z}>{name}</text>)}
      {!known && <g mask="url(#fog)"><rect x="-90" y="-90" width="180" height="180" fill="#dcc592" /><g stroke="#c4a86f" strokeWidth=".5" fill="none">{Array.from({ length: 40 }, (_, i) => <path key={i} d={`M${-48 + ((i * 37) % 96)} ${-40 + ((i * 23) % 70)}q2.500-3 5 0t5 0`} />)}</g></g>}
      {step && liveTargets(story).map((i) => pin(step.targets[i]![0], step.targets[i]![1], i))}
      <g ref={me}><circle r="1.900" fill="#14264d" stroke="#fff3d6" strokeWidth=".5" /><path d="M0-3.900 1.300-2H-1.300Z" fill="#14264d" /><path d="M-.9.700 0-1.100.9.700Z" fill="#fff3d6" /></g>
    </svg>
  );
}

export function Panel({ kind }: { kind: 'map' | 'log' }) {
  const story = useStory();
  const beat = beatOf(story);
  const plan = PLANS[beat.id];
  if (kind === 'map' && plan) return <section className="panel" role="dialog" aria-label="Town map"><TownPlan plan={plan} /></section>;
  return (
    <section className="panel log" role="dialog" aria-label="Mission log">
      <h2>{beat.title}</h2>
      <ol>
        {beat.steps.slice(0, story.step + 1).map((s, i) => <li key={s.id} className={i < story.step ? 'done' : 'now'}><i><Icon id={i < story.step ? 'check' : s.icon} /></i>{s.task}</li>)}
      </ol>
    </section>
  );
}
