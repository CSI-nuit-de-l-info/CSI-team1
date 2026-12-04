import React, { useMemo, useRef } from 'react';
import { MuseumLink } from './Links.jsx';
import { TemporalClock } from './TemporalClock.jsx';
import { routeHref } from './navigation.js';
import { exhibitsGuide } from './art.js';

// Temporal aperture: perspective rings around the instrument (middle plane).
// Original geometry; the photograph behind it is the credited Carina image.
const rings = [
  [300, 300, 214, 236, .9], [300, 300, 246, 268, .62], [300, 300, 276, 296, .38],
];
const sparks = Array.from({ length: 36 }, (_, index) => {
  const angle = index * 2.39996;
  const distance = 228 + (index % 9) * 9;
  return [300 + Math.cos(angle) * distance, 300 + Math.sin(angle) * distance * .94, index % 6 === 0 ? 1.8 : .8];
});

export function EntranceDepth({ navigate, exhibits = [] }) {
  const frame = useRef(0);

  // One coalesced frame per pointer burst, mouse only, bounded displacement.
  function drift(event) {
    if (event.pointerType !== 'mouse' || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const scene = event.currentTarget.closest('.museum-entrance');
    if (!scene || frame.current) return;
    const { clientX, clientY } = event;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const bounds = scene.getBoundingClientRect();
      const x = Math.max(-.5, Math.min(.5, (clientX - bounds.left) / bounds.width - .5));
      const y = Math.max(-.5, Math.min(.5, (clientY - bounds.top) / bounds.height - .5));
      scene.style.setProperty('--px', (x * 22).toFixed(1) + 'px');
      scene.style.setProperty('--py', (y * 18).toFixed(1) + 'px');
      scene.style.setProperty('--lx', ((x + .5) * 100).toFixed(1) + '%');
      scene.style.setProperty('--ly', ((y + .5) * 100).toFixed(1) + '%');
    });
  }

  const stops = useMemo(() => exhibits.map(exhibit => ({
    id: exhibit.id, year: exhibit.year, kind: exhibit.kind,
    title: exhibitsGuide[exhibit.id]?.milestone ?? exhibit.title,
  })), [exhibits]);
  // The instrument rests on the latest dated destination of the collection.
  const resting = useMemo(() => stops.reduce((latest, stop) => !latest || stop.year > latest.year ? stop : latest, null), [stops]);
  const hrefOf = id => routeHref({ page: 'timeline', id });

  return <>
    <div className="entrance-backdrop" aria-hidden="true"><div className="hero-sky" /><div className="entrance-light" /></div>
    <div className="entrance-pointer" aria-hidden="true" onPointerMove={drift} />
    <div className="entrance-aperture" onPointerMove={drift}>
      <div className="entrance-portal" aria-hidden="true">
        <svg viewBox="0 0 600 600" fill="none">
          <defs>
            <radialGradient id="aperture-air">
              <stop offset=".3" stopColor="#070B16" stopOpacity=".94"/>
              <stop offset=".58" stopColor="#0C1E3D" stopOpacity=".72"/>
              <stop offset=".8" stopColor="#1B3A66" stopOpacity=".22"/>
              <stop offset="1" stopColor="#1B3A66" stopOpacity="0"/>
            </radialGradient>
            <linearGradient id="aperture-rim" x1="0" x2="1" y1="0" y2="1">
              <stop stopColor="#78B9FF" stopOpacity=".9"/>
              <stop offset=".46" stopColor="#2A4E80" stopOpacity=".35"/>
              <stop offset=".78" stopColor="#78B9FF" stopOpacity=".55"/>
              <stop offset="1" stopColor="#FFB56B" stopOpacity=".95"/>
            </linearGradient>
          </defs>
          <circle cx="300" cy="300" r="300" fill="url(#aperture-air)"/>
          <g className="aperture-sparks" fill="#DCE9FF">{sparks.map(([x, y, r], index) =>
            <circle key={index} cx={x} cy={y} r={r} opacity={index % 3 === 0 ? .7 : .3}/>)}</g>
          <g className="aperture-rings">{rings.map(([x, y, rx, ry, opacity], index) =>
            <ellipse key={rx} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${-18 + index * 9} ${x} ${y})`}
              stroke="url(#aperture-rim)" strokeWidth={index === 0 ? 2 : 1.2} opacity={opacity} strokeDasharray={index === 2 ? '2 7' : undefined}/>)}
          </g>
          <path className="aperture-flare" d="M118 176c52-74 140-112 228-100" stroke="#FFB56B" strokeWidth="2" strokeLinecap="round" opacity=".7"/>
          <path d="M486 404c-30 64-86 106-150 120" stroke="#78B9FF" strokeWidth="1.4" strokeLinecap="round" opacity=".55"/>
        </svg>
      </div>
      {resting && <div className="entrance-instrument">
        <TemporalClock compact stops={stops} currentId={resting.id} getHref={hrefOf}
          label="Horloge temporelle : choisir une destination de la traversée"
          onSelect={id => navigate(hrefOf(id))} />
      </div>}
      <MuseumLink className="portal-entry" route={{ page: 'timeline' }} navigate={navigate}>
        <span className="portal-entry-icon" aria-hidden="true">↗</span><span>Entrer dans le portail</span>
      </MuseumLink>
    </div>
  </>;
}
