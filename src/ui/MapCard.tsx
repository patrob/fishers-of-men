import { useEffect, useRef, useState } from 'react';
import { TUNING } from '../data/tuning';
import { useGame } from '../game/store';

/** Peter's road up the coast: Jerusalem, Joppa, Caesarea (Acts 9:43 - 10:24). */
const ROAD = 'M650 560 C610 548 560 530 528 500 C520 440 524 380 540 318';
const LATER = [{ name: 'Antioch', x: 640, y: 120 }, { name: 'Corinth', x: 205, y: 190 }, { name: 'Rome', x: 70, y: 78 }];

export function MapCard() {
  const [going, setGoing] = useState(false);
  const [t, setT] = useState(0);
  const path = useRef<SVGPathElement>(null);
  const send = useGame((s) => s.send);

  useEffect(() => {
    if (!going) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, now - start) / (TUNING.mapTravelSeconds * 1000));
      setT(k);
      if (k < 1) frame = requestAnimationFrame(tick);
      else send({ type: 'settle', target: 0 });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [going, send]);

  const length = path.current?.getTotalLength() ?? 0;
  const at = path.current?.getPointAtLength(length * t) ?? { x: 650, y: 560 };
  return (
    <div className="map" role="dialog" aria-label="Map">
      <svg viewBox="0 0 800 640" preserveAspectRatio="xMaxYMid slice">
        <rect width="800" height="640" fill="#3f8ea6" />
        <g stroke="#62a9bb" strokeWidth="5" strokeLinecap="round" fill="none">
          <path d="M90 420q20-14 40 0t40 0M260 500q20-14 40 0t40 0M330 300q20-14 40 0t40 0M120 560q20-14 40 0t40 0M390 420q20-14 40 0t40 0" />
        </g>
        <g fill="#ead6a8" stroke="#c6a468" strokeWidth="6" strokeLinejoin="round">
          <path d="M560 -20 L545 60 590 110 585 200 560 260 538 330 522 400 512 480 480 560 430 660 H820 V-20Z" />
          <path d="M540 -20 L520 50 460 84 380 70 330 96 300 60 310 -20Z" />
          <path d="M-20 -20 H150 L128 40 170 110 150 150 96 128 40 60 -20 40Z" />
          <path d="M180 -20 H290 L270 70 290 130 250 150 262 214 220 236 180 190 190 120Z" />
          <path d="M395 190 L470 176 480 196 420 214Z" />
        </g>
        <path d="M762 220q-16 20 0 42t4-40Z" fill="#3f8ea6" /><path d="M772 480q-18 50 2 90t6-88Z" fill="#3f8ea6" /><path d="M765 265q-6 90 8 214" stroke="#3f8ea6" strokeWidth="6" fill="none" />
        <path ref={path} d={ROAD} fill="none" stroke="#a24a32" strokeWidth="9" strokeLinecap="round" strokeDasharray="2 20" />
        {[{ name: 'Jerusalem', x: 650, y: 560, dx: 0 }, { name: 'Joppa', x: 528, y: 500, dx: -52 }].map((c) => (
          <g key={c.name}><circle cx={c.x} cy={c.y} r="13" fill="#a24a32" stroke="#fff6e0" strokeWidth="5" /><text x={c.x + (c.dx ?? 0)} y={c.y + (c.dx ? 9 : -26)} textAnchor="middle" stroke={c.dx ? "#3f8ea6" : "#ead6a8"} style={c.dx ? { fill: "#fff6e0" } : undefined} strokeWidth="6" paintOrder="stroke">{c.name}</text></g>
        ))}
        {LATER.map((c) => <g key={c.name} opacity=".55"><circle cx={c.x} cy={c.y} r="11" fill="#7a6a55" /><text x={c.x + 20} y={c.y + 8}>{c.name}</text></g>)}
        <text x="586" y="330" className="big">Caesarea</text>
        {going && <g transform={`translate(${at.x} ${at.y - 20 - Math.abs(Math.sin(t * 40)) * 7})`}><circle r="25" fill="#dfa63f" stroke="#fff6e0" strokeWidth="5" /><g transform="translate(-15 -15) scale(.63)" fill="#3c2a1e"><path d="M15 5c5 0 7 6 6 12-.6 4-3 6-6 6s-5-3-5.500-7C9 10 11 5 15 5Zm-4 21 9-1c1 5-1 9-4.500 9S11 31 11 26ZM33 14c4 0 6 5 5.500 11-.5 4-2.500 7-5.500 7s-5.400-2-6-6c-1-6 1-12 6-12Zm-5 20 9 1c0 5-1 8-4.500 8S27 39 28 34Z" /></g></g>}
        {!going && (
          <g className="pin" role="button" tabIndex={0} aria-label="Travel to Caesarea" onPointerDown={() => setGoing(true)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setGoing(true); }}>
            <circle cx="540" cy="296" r="64" fill="transparent" />
            <circle className="ping" cx="540" cy="318" r="26" fill="none" stroke="#a24a32" strokeWidth="6" />
            <path d="M540 244a34 34 0 0 1 34 34c0 20-22 36-34 58-12-22-34-38-34-58a34 34 0 0 1 34-34Z" fill="#a24a32" stroke="#fff6e0" strokeWidth="5" /><circle cx="540" cy="278" r="12" fill="#fff6e0" />
          </g>
        )}
      </svg>
    </div>
  );
}
