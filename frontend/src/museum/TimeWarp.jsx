import React, { useEffect, useState } from 'react';
import { museumRooms } from '../museumRooms.js';

const PRESENT = 2026;
const COUNT_MS = 560;
const LIFETIME_MS = 900;
const labels = { future: 'Saut vers le futur', past: 'Retour dans le passé' };

function motionAllowed() {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Purely decorative: the page swap is announced by the focus move in the
// navigation hook, so this overlay is hidden from assistive technology and
// never intercepts clicks.
function Overlay({ journey }) {
  const room = journey.kind === 'room' ? museumRooms.find(item => item.id === journey.room) : null;
  const start = journey.from ?? PRESENT;
  const end = journey.to ?? start;
  const [year, setYear] = useState(start);
  const [alive, setAlive] = useState(true);

  useEffect(() => {
    let frame;
    const began = performance.now();
    const tick = now => {
      const progress = Math.min(1, (now - began) / COUNT_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      setYear(Math.round(start + (end - start) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    if (!room && start !== end) frame = requestAnimationFrame(tick);
    const timer = setTimeout(() => setAlive(false), LIFETIME_MS);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [start, end, room]);

  if (!alive) return null;
  return <div className="time-warp" data-kind={journey.kind} aria-hidden="true" style={room ? { '--warp-tint': room.accent } : undefined}>
    <div className="time-warp-tunnel" />
    <div className="time-warp-flash" />
    {room ? <div className="time-warp-readout">
      <span className="time-warp-label">Salle · {room.theme}</span>
      <strong className="time-warp-room">{room.title}</strong>
    </div> : <div className="time-warp-readout">
      <span className="time-warp-label">{labels[journey.kind]}</span>
      <strong className="time-warp-year">{year}</strong>
      <span className="time-warp-route">{start} <span>→</span> {end}</span>
    </div>}
  </div>;
}

export function TimeWarp({ journey }) {
  if (!journey || !['future', 'past', 'room'].includes(journey.kind) || !motionAllowed()) return null;
  if (journey.kind === 'room' && !museumRooms.some(room => room.id === journey.room)) return null;
  return <Overlay key={journey.id} journey={journey} />;
}
