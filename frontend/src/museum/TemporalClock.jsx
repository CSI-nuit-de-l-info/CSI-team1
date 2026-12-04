import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { animateNumber, easeOutCubic, jumpProfile, prefersReducedMotion } from './motion.js';
import './temporalClock.css';

// Instrument geometry, in SVG user units (viewBox 0 0 400 400).
const C = 200;
const ARC_START = -135;
const ARC_END = 135;
const MIN_SEPARATION = 6; // degrees between two stop markers
const R = { bezelOut: 194, bezelIn: 186, minorOut: 181, minorIn: 175, majorIn: 158, majorOut: 183, marker: 168, decade: 144, streakIn: 118, streakOut: 134, orbit: 108, hand: 150 };
const MINOR_TICKS = 120;
const ORBIT_TRAVEL = 48; // degrees the orbital ring counter-rotates per jump

const polar = (radius, angle) => {
  const a = angle * Math.PI / 180;
  return [C + radius * Math.sin(a), C - radius * Math.cos(a)];
};
const fmt = n => Math.round(n * 100) / 100;
const inArc = angle => angle >= ARC_START - 0.01 && angle <= ARC_END + 0.01;

// Linear year → angle placement, then enforce a minimum angular separation
// while preserving order. Falls back to even spacing when the arc is too full.
export function placeStops(stops) {
  const sorted = stops
    .map((stop, order) => ({ ...stop, title: stop.title ?? '', order }))
    .filter(stop => Number.isFinite(stop.year))
    .sort((a, b) => a.year - b.year || a.order - b.order);
  const n = sorted.length;
  if (!n) return [];
  if (n === 1) return [{ ...sorted[0], angle: 0, index: 0 }];
  const min = sorted[0].year;
  const max = sorted[n - 1].year;
  const sweep = ARC_END - ARC_START;
  let angles = sorted.map((stop, i) => max === min
    ? ARC_START + sweep * i / (n - 1)
    : ARC_START + sweep * (stop.year - min) / (max - min));
  if ((n - 1) * MIN_SEPARATION > sweep) {
    angles = sorted.map((_, i) => ARC_START + sweep * i / (n - 1));
  } else {
    for (let i = 1; i < n; i += 1) angles[i] = Math.max(angles[i], angles[i - 1] + MIN_SEPARATION);
    angles[n - 1] = Math.min(angles[n - 1], ARC_END);
    for (let i = n - 2; i >= 0; i -= 1) angles[i] = Math.min(angles[i], angles[i + 1] - MIN_SEPARATION);
  }
  return sorted.map((stop, i) => ({ ...stop, angle: angles[i], index: i }));
}

// Piecewise-linear year → angle, consistent with the (possibly spread) stops.
function yearToAngle(placed, year) {
  for (let i = 1; i < placed.length; i += 1) {
    const a = placed[i - 1];
    const b = placed[i];
    if (year >= a.year && year <= b.year && b.year > a.year) {
      return a.angle + (b.angle - a.angle) * (year - a.year) / (b.year - a.year);
    }
  }
  return null;
}

function nearestStop(placed, angle) {
  let best = null;
  for (const stop of placed) {
    if (!best || Math.abs(stop.angle - angle) < Math.abs(best.angle - angle)) best = stop;
  }
  return best;
}

const signed = delta => (delta > 0 ? '+' : delta < 0 ? '−' : '±') + Math.abs(delta) + (Math.abs(delta) > 1 ? ' ans' : ' an');

// `interactive={false}` draws the same instrument as a pure visual: no links,
// no drag zone, no tab stops and no live region (used inside the homepage gateway).
export function TemporalClock({ stops, currentId, onSelect, getHref, compact = false, label = 'Horloge temporelle', announce = true, interactive = true }) {
  const uid = useId().replace(/:/g, '');
  // Keyed on content, so a parent passing a fresh array each render is harmless.
  const signature = JSON.stringify((stops ?? []).map(stop => [stop.id, stop.year, stop.title, stop.kind]));
  const placed = useMemo(() => placeStops(stops ?? []), [signature]);
  const current = placed.find(stop => stop.id === currentId) ?? placed[0] ?? null;
  const currentYear = current?.year ?? null;
  const currentIndex = current?.index ?? -1;
  const currentKey = current?.id ?? null;
  const currentTitle = current?.title ?? '';

  const [displayYear, setDisplayYear] = useState(currentYear);
  const [travel, setTravel] = useState({ direction: 'forward', travelling: false, delta: null, duration: 0 });
  const [orbitAngle, setOrbitAngle] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [ghostId, setGhostId] = useState(null);

  const shownYear = useRef(currentYear); // last value painted in the readout
  const arrived = useRef({ id: current?.id ?? null, year: currentYear, index: currentIndex });
  const markerRefs = useRef(new Map());
  const pendingFocus = useRef(false);
  const svgRef = useRef(null);
  const drag = useRef(null);

  // Travel: runs whenever the target stop changes. Any in-flight count or
  // arrival timer is cancelled by the cleanup, so rapid changes resolve to the
  // latest target and the readout always ends on its exact year.
  useEffect(() => {
    if (currentKey === null) return undefined;
    const current = { id: currentKey, year: currentYear, index: currentIndex, title: currentTitle };
    const previous = arrived.current;
    if (previous.id === current.id && previous.year === current.year) {
      arrived.current = current;
      setDisplayYear(current.year);
      shownYear.current = current.year;
      setTravel(state => (state.travelling ? { ...state, travelling: false } : state));
      return undefined;
    }
    const fromStopYear = Number.isFinite(previous.year) ? previous.year : current.year;
    const profile = jumpProfile(fromStopYear, current.year, previous.index >= 0 ? Math.abs(current.index - previous.index) : 1);
    const reduced = prefersReducedMotion();
    const duration = reduced ? 0 : profile.duration;
    const direction = profile.direction === 'none'
      ? (current.index < previous.index ? 'backward' : 'forward')
      : profile.direction;
    const target = current;
    arrived.current = target;

    setTravel({ direction, travelling: duration > 0, delta: current.year - fromStopYear, duration });
    if (!reduced) setOrbitAngle(angle => angle + (direction === 'backward' ? ORBIT_TRAVEL : -ORBIT_TRAVEL) * (profile.major ? 2 : 1));

    const start = Number.isFinite(shownYear.current) ? shownYear.current : fromStopYear;
    const cancelCount = animateNumber({
      from: start,
      to: current.year,
      duration,
      ease: easeOutCubic,
      onUpdate: value => {
        const year = Math.round(value);
        shownYear.current = year;
        setDisplayYear(year);
      },
    });

    // Arrival is timer-driven, not frame-driven: even if frames are throttled
    // (background tab), the readout snaps to the exact target year.
    const land = () => {
      cancelCount();
      shownYear.current = target.year;
      setDisplayYear(target.year);
      setTravel(state => ({ ...state, travelling: false }));
      setAnnouncement(`Destination : ${target.year} — ${target.title}`);
    };
    const timer = duration > 0 ? setTimeout(land, duration) : null;
    if (!timer) land();

    if (pendingFocus.current) {
      pendingFocus.current = false;
      markerRefs.current.get(current.id)?.focus({ preventScroll: true });
    }
    return () => {
      cancelCount();
      if (timer) clearTimeout(timer);
    };
  }, [currentKey, currentYear, currentIndex, currentTitle]);

  const select = useCallback((id, focus = false) => {
    if (!id || id === current?.id) return;
    pendingFocus.current = focus;
    onSelect?.(id);
  }, [current, onSelect]);

  const onMarkerClick = (event, id) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(id);
  };

  const onKeyDown = event => {
    if (!placed.length || event.altKey || event.ctrlKey || event.metaKey) return;
    let next = null;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = placed[Math.max(0, currentIndex - 1)];
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = placed[Math.min(placed.length - 1, currentIndex + 1)];
    else if (event.key === 'Home') next = placed[0];
    else if (event.key === 'End') next = placed[placed.length - 1];
    if (!next) return;
    event.preventDefault();
    if (next.id === current?.id) return;
    select(next.id, true);
  };

  // Bezel drag: pointer angle → nearest stop, committed on release.
  const angleFromPointer = event => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || !box.width) return null;
    const x = (event.clientX - box.left) / box.width * 400 - C;
    const y = (event.clientY - box.top) / box.height * 400 - C;
    const angle = Math.atan2(x, -y) * 180 / Math.PI; // 0° = top, clockwise
    return Math.max(ARC_START, Math.min(ARC_END, angle));
  };
  const onDragStart = event => {
    if (event.button !== 0 || placed.length < 2) return;
    const angle = angleFromPointer(event);
    if (angle === null) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { pointerId: event.pointerId };
    setGhostId(nearestStop(placed, angle)?.id ?? null);
  };
  const onDragMove = event => {
    if (drag.current?.pointerId !== event.pointerId) return;
    const angle = angleFromPointer(event);
    if (angle !== null) setGhostId(nearestStop(placed, angle)?.id ?? null);
  };
  const endDrag = (event, commit) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    const angle = commit ? angleFromPointer(event) : null;
    const target = angle !== null ? nearestStop(placed, angle) : null;
    setGhostId(null);
    if (target) select(target.id);
  };

  // Static scale geometry.
  const scale = useMemo(() => {
    const minor = Array.from({ length: MINOR_TICKS }, (_, i) => {
      const angle = -180 + i * 360 / MINOR_TICKS;
      const long = i % 5 === 0;
      const [x1, y1] = polar(long ? R.minorIn - 4 : R.minorIn, angle);
      const [x2, y2] = polar(R.minorOut, angle);
      return { key: i, d: `M${fmt(x1)} ${fmt(y1)}L${fmt(x2)} ${fmt(y2)}`, active: inArc(angle), long };
    });
    const decades = [];
    if (placed.length > 1 && !compact) {
      const first = Math.ceil(placed[0].year / 10) * 10;
      const last = placed[placed.length - 1].year;
      let lastAngle = -Infinity;
      for (let year = first; year <= last; year += 10) {
        const angle = yearToAngle(placed, year);
        if (angle === null || angle - lastAngle < 18) continue;
        lastAngle = angle;
        const [x, y] = polar(R.decade, angle);
        const [x1, y1] = polar(R.majorIn - 6, angle);
        const [x2, y2] = polar(R.majorIn - 1, angle);
        decades.push({ year, x: fmt(x), y: fmt(y), d: `M${fmt(x1)} ${fmt(y1)}L${fmt(x2)} ${fmt(y2)}` });
      }
    }
    const streaks = Array.from({ length: 18 }, (_, i) => {
      const angle = i * 20 + 10;
      const [x1, y1] = polar(R.streakIn, angle);
      const [x2, y2] = polar(R.streakOut, angle);
      return `M${fmt(x1)} ${fmt(y1)}L${fmt(x2)} ${fmt(y2)}`;
    });
    const arcFrom = polar(R.majorOut + 1, ARC_START);
    const arcTo = polar(R.majorOut + 1, ARC_END);
    const arc = `M${fmt(arcFrom[0])} ${fmt(arcFrom[1])}A${R.majorOut + 1} ${R.majorOut + 1} 0 1 1 ${fmt(arcTo[0])} ${fmt(arcTo[1])}`;
    return { minor, decades, streaks, arc };
  }, [placed, compact]);

  if (!current) return null;

  const ghost = ghostId ? placed.find(stop => stop.id === ghostId) : null;
  const readoutStop = ghost ?? current;
  const handAngle = current.angle;
  const style = {
    '--hand-angle': `${handAngle}deg`,
    '--orbit-angle': `${orbitAngle}deg`,
    '--clock-dur': `${travel.duration || 900}ms`,
  };
  const yearShown = ghost ? ghost.year : (Number.isFinite(displayYear) ? displayYear : current.year);

  return <div className={'temporal-clock' + (compact ? ' is-compact' : '') + (interactive ? '' : ' is-static')} style={style}
    data-direction={travel.direction} data-travelling={travel.travelling ? 'true' : 'false'}
    data-dragging={ghost ? 'true' : 'false'}>
    <svg ref={svgRef} className="tc-instrument" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`tc-well-${uid}`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" className="tc-well-in" />
          <stop offset="100%" className="tc-well-out" />
        </radialGradient>
      </defs>
      <circle className="tc-bezel" cx={C} cy={C} r={R.bezelOut} />
      <circle className="tc-face" cx={C} cy={C} r={R.bezelIn} fill={`url(#tc-well-${uid})`} />
      <path className="tc-arc" d={scale.arc} />
      <g className="tc-minor">
        {scale.minor.map(tick => <path key={tick.key} d={tick.d}
          className={(tick.active ? 'is-active' : 'is-idle') + (tick.long ? ' is-long' : '')} />)}
      </g>
      {scale.decades.length > 0 && <g className="tc-decades">
        {scale.decades.map(item => <g key={item.year}>
          <path d={item.d} />
          <text x={item.x} y={item.y} dy="0.35em" textAnchor="middle">{item.year}</text>
        </g>)}
      </g>}
      <g className="tc-major">
        {placed.map(stop => {
          const [x1, y1] = polar(R.majorIn, stop.angle);
          const [x2, y2] = polar(R.majorOut, stop.angle);
          const state = stop.id === current.id ? ' is-current' : stop.id === ghostId ? ' is-ghost' : '';
          return <path key={stop.id} className={'tc-major-tick tc-kind-' + (stop.kind ?? 'none') + state}
            d={`M${fmt(x1)} ${fmt(y1)}L${fmt(x2)} ${fmt(y2)}`} />;
        })}
      </g>
      <g className="tc-streaks">{scale.streaks.map(d => <path key={d} d={d} />)}</g>
      <g className="tc-orbit">
        <g className="tc-orbit-idle">
          <circle className="tc-orbit-ring" cx={C} cy={C} r={R.orbit} />
          <circle className="tc-orbit-inner" cx={C} cy={C} r={R.orbit - 10} />
          {[0, 120, 240].map(angle => {
            const [x, y] = polar(R.orbit, angle);
            return <circle key={angle} className="tc-orbit-node" cx={fmt(x)} cy={fmt(y)} r={angle === 0 ? 3.2 : 2.2} />;
          })}
          {[60, 180, 300].map(angle => {
            const [x1, y1] = polar(R.orbit - 14, angle);
            const [x2, y2] = polar(R.orbit + 6, angle);
            return <path key={angle} className="tc-orbit-tick" d={`M${fmt(x1)} ${fmt(y1)}L${fmt(x2)} ${fmt(y2)}`} />;
          })}
        </g>
      </g>
      {ghost && ghost.id !== current.id && <g className="tc-ghost-hand" style={{ '--ghost-angle': `${ghost.angle}deg` }}>
        <path d={`M${C} ${C - R.orbit - 12}L${C} ${C - R.hand}`} />
      </g>}
      <g className="tc-hand">
        <circle className="tc-hand-pivot" cx={C} cy={C - R.orbit} r={4} />
        <path className="tc-hand-shaft" d={`M${C} ${C - R.orbit - 12}L${C} ${C - R.hand + 6}`} />
        <path className="tc-hand-tip" d={`M${C} ${C - R.hand - 8}L${C - 5} ${C - R.hand + 4}L${C + 5} ${C - R.hand + 4}Z`} />
      </g>
    </svg>

    {interactive && <svg className="tc-drag-zone" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <circle cx={C} cy={C} r={(R.bezelOut + R.majorIn) / 2} strokeWidth={R.bezelOut - R.majorIn + 10}
        onPointerDown={onDragStart} onPointerMove={onDragMove}
        onPointerUp={event => endDrag(event, true)} onPointerCancel={event => endDrag(event, false)}
        onLostPointerCapture={event => endDrag(event, false)} />
    </svg>}

    <div className="tc-readout" aria-hidden="true">
      <span className="tc-eyebrow">{ghost ? 'Visée' : 'Escale'}</span>
      <strong className="tc-year">{yearShown}</strong>
      {!compact && <span className="tc-title">{readoutStop.title}</span>}
      <span className="tc-delta" data-visible={ghost || travel.delta ? 'true' : 'false'}>
        {ghost ? `Δ ${signed(ghost.year - current.year)}` : travel.delta ? `Δ ${signed(travel.delta)}` : ' '}
      </span>
    </div>

    {interactive ? <div className="tc-markers" role="group" aria-label={label} onKeyDown={onKeyDown}>
      {placed.map(stop => {
        const [x, y] = polar(R.marker, stop.angle);
        const isCurrent = stop.id === current.id;
        return <a key={stop.id}
          ref={node => { if (node) markerRefs.current.set(stop.id, node); else markerRefs.current.delete(stop.id); }}
          href={getHref ? getHref(stop.id) : undefined}
          className={'tc-marker tc-kind-' + (stop.kind ?? 'none') + (isCurrent ? ' is-current' : '') + (stop.id === ghostId ? ' is-ghost' : '')}
          style={{ left: `${x / 4}%`, top: `${y / 4}%` }}
          tabIndex={isCurrent ? 0 : -1}
          aria-label={`${stop.year} — ${stop.title}`}
          aria-current={isCurrent ? 'step' : undefined}
          title={`${stop.year} — ${stop.title}`}
          onClick={event => onMarkerClick(event, stop.id)}>
          <span className="tc-dot" aria-hidden="true" />
        </a>;
      })}
    </div> : <div className="tc-markers" aria-hidden="true">
      {placed.map(stop => {
        const [x, y] = polar(R.marker, stop.angle);
        return <span key={stop.id} className={'tc-marker tc-kind-' + (stop.kind ?? 'none') + (stop.id === current.id ? ' is-current' : '')}
          style={{ left: `${x / 4}%`, top: `${y / 4}%` }}><span className="tc-dot" /></span>;
      })}
    </div>}
    {announce && interactive && <p className="tc-sr" aria-live="polite" aria-atomic="true">{announcement}</p>}
  </div>;
}
