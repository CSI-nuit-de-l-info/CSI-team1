import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { readStorage, saveStorage } from '../../museum.js';
import { exhibitsGuide } from './art.js';
import { routeHref } from './navigation.js';
import { TemporalClock } from './TemporalClock.jsx';

const seenKey = 'horizon2046-vortex-seen';
// The first crossing is the cinematic one; later crossings are brief.
const FULL_MS = 1200;
const QUICK_MS = 480;
const ARRIVAL_MS = 420;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;


// Shown while the catalogue is loading or offline, so the gateway keeps its place.
const fallbackStops = [2006, 2016, 2026, 2036, 2046].map(year => ({ id: 'y' + year, year, title: '', kind: year > 2026 ? 'fiction' : 'archive' }));

export function EntranceDepth({ navigate, exhibits = [] }) {
  const [dive, setDive] = useState(null);
  const finish = useRef(null);

  // Vortex → museum plan. Skippable (click, Escape, Enter, Space, the Skip button),
  // never replayed at full length, and instant when motion is reduced.
  function enter(event) {
    event.preventDefault();
    if (dive) { finish.current?.(); return; }
    // Arrive inside the museum itself: the plan with its six rooms, no
    // intermediate page and no further click.
    const land = () => {
      flushSync(() => navigate(routeHref({ page: 'map' }), { keepPosition: true }));
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.getElementById('map-title')?.focus({ preventScroll: true });
    };
    if (reduced()) { land(); return; }
    const full = !readStorage(seenKey, false);
    saveStorage(seenKey, true);
    setDive({ mode: full ? 'full' : 'quick', phase: 'dive' });
    document.documentElement.dataset.vortex = full ? 'full' : 'quick';
    let done = false;
    const timers = [];
    const cleanup = () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
    };
    finish.current = () => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      cleanup();
      land();
      delete document.documentElement.dataset.vortex;
      document.documentElement.dataset.vortexArrive = '';
      setDive(previous => previous && { ...previous, phase: 'arrive' });
      timers.push(setTimeout(() => {
        delete document.documentElement.dataset.vortexArrive;
        setDive(null);
      }, ARRIVAL_MS));
    };
    function onKey(keyEvent) {
      if (['Escape', 'Enter', ' '].includes(keyEvent.key)) { keyEvent.preventDefault(); finish.current(); }
    }
    function onPointer() { finish.current(); }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    timers.push(setTimeout(() => finish.current(), full ? FULL_MS : QUICK_MS));
  }
  useEffect(() => () => {
    delete document.documentElement.dataset.vortex;
    delete document.documentElement.dataset.vortexArrive;
  }, []);

  const stops = useMemo(() => exhibits.length ? exhibits.map(exhibit => ({
    id: exhibit.id, year: exhibit.year, kind: exhibit.kind,
    title: exhibitsGuide[exhibit.id]?.milestone ?? exhibit.title,
  })) : fallbackStops, [exhibits]);
  // The instrument rests on the latest dated destination of the collection.
  const resting = stops.reduce((latest, stop) => !latest || stop.year > latest.year ? stop : latest, null);

  function drift(event) {
    if (event.pointerType !== 'mouse' || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const scene = event.currentTarget.closest('.museum-entrance');
    const bounds = scene.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    scene.style.setProperty('--px', x * 22 + 'px');
    scene.style.setProperty('--py', y * 18 + 'px');
  }

  return <>
    <div className="entrance-backdrop" aria-hidden="true"><div className="hero-sky" /></div>
    <div className="entrance-pointer" aria-hidden="true" onPointerMove={drift} />
    {/* The temporal clock is the gateway's visual: the whole instrument enters
        the museum on click. It is decorative for assistive technology; the
        "Entrer dans le musée" link below is the accessible, keyboard control. */}
    <div className="entrance-portal" aria-hidden="true">
      <div className="entrance-clock" onClick={enter} onPointerMove={drift}>
        <TemporalClock compact interactive={false} stops={stops} currentId={resting?.id} />
      </div>
    </div>
    <a className="portal-entry" href="/?view=map" onClick={enter} onPointerMove={drift}>
      <span className="portal-entry-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </span><span>Entrer dans le musée</span>
    </a>
    {dive && <div className="vortex-veil" data-phase={dive.phase} data-mode={dive.mode} aria-hidden="true" />}
    {dive?.mode === 'full' && dive.phase === 'dive' && <button type="button" className="vortex-skip" onClick={() => finish.current?.()}>Passer l’entrée</button>}
  </>;
}
