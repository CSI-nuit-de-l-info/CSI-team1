import React, { useRef, useState } from 'react';
import { museumRooms } from '../museumRooms.js';
import { ExhibitLink, MuseumLink } from './Links.jsx';
import { labels, thumbnailOf } from './art.js';
import { routeHref } from './navigation.js';

export function RoomIcon({ name }) {
  const icons = {
    orbit: <><ellipse cx="16" cy="16" rx="13" ry="6" transform="rotate(-28 16 16)"/><circle cx="16" cy="16" r="4"/><circle cx="25" cy="9" r="2" fill="currentColor"/></>,
    health: <><path d="M7 4c0 16 18 8 18 24M25 4c0 16-18 8-18 24M10 7h12M12 13h8m-8 6h8m-10 6h12"/></>,
    compute: <><rect x="7" y="7" width="18" height="18" rx="3"/><path d="M12 13h8v7h-8zM11 3v4m10-4v4m-10 18v4m10-4v4M3 11h4m-4 10h4m18-10h4m-4 10h4"/></>,
    leaf: <><path d="M6 27C3 12 15 7 27 5c-1 12-6 24-21 22ZM6 27 22 10m-12 9h8"/></>,
    wave: <path d="M3 17c6 0 6-8 13-8 5 0 6 3 6 6-3-2-6 0-5 4 1 5 7 6 12 3M3 24c5 2 8 1 11-1"/>,
    future: <><path d="M16 2c1 9 5 13 14 14-9 1-13 5-14 14C15 21 11 17 2 16 11 15 15 11 16 2Z"/><path d="M25 4v6m-3-3h6M7 23v6m-3-3h6"/></>,
  };
  return <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65">{icons[name]}</svg>;
}

/* ---------- Isometric architecture ----------
   Plan coordinates (x, y, z) in metres-like units, projected at 30°.
   The hall sits at the origin; the six pavilions keep the original layout
   (three rooms behind the hall, three in front). */
const VIEW = { width: 1000, height: 730, cx: 500, cy: 360, unit: 26 };
const COS = Math.cos(Math.PI / 6);
const iso = (x, y, z = 0) => [VIEW.cx + (x - y) * COS * VIEW.unit, VIEW.cy + (x + y) * .5 * VIEW.unit - z * VIEW.unit];
const pts = list => list.map(([x, y, z]) => iso(x, y, z).map(n => n.toFixed(1)).join(',')).join(' ');
const HALF = 1.7;
const HEIGHT = 2.6;

const layout = {
  health: { at: [-5.6, -5.6], door: 'y', label: 'top' },
  exploration: { at: [-8, 0], door: 'x', label: 'top' },
  computing: { at: [0, -8], door: 'y', label: 'top' },
  sustainability: { at: [0, 8], door: 'x' },
  future: { at: [8, 0], door: 'y' },
  oceans: { at: [5.6, 5.6], door: 'x' },
};
const depthOrder = ['health', 'exploration', 'computing', 'hall', 'sustainability', 'future', 'oceans'];

// A point on one of the two visible walls: t runs along the wall, z upward.
function wallPoint([cx, cy], face, t, z) {
  return face === 'x' ? [cx + HALF, cy + t, z] : [cx + t, cy + HALF, z];
}
function archDoor(at, face, width = 1.25, spring = 1.05) {
  const r = width / 2;
  const points = [wallPoint(at, face, -r, 0), wallPoint(at, face, -r, spring)];
  for (let step = 1; step < 12; step++) {
    const angle = Math.PI - (step / 12) * Math.PI;
    points.push(wallPoint(at, face, r * Math.cos(angle), spring + r * Math.sin(angle) * 1.15));
  }
  points.push(wallPoint(at, face, r, spring), wallPoint(at, face, r, 0));
  return points;
}

// Rooftop sculptures: one scientific emblem per room, drawn in screen space.
function Emblem({ id, x, y }) {
  switch (id) {
    case 'exploration': return <g className="emblem" transform={`translate(${x} ${y})`}>
      <path d="M-24 0a24 12 0 0 0 48 0" className="emblem-base" />
      <path d="M-20 -1a20 24 0 0 1 40 0Z" className="emblem-fill" />
      <path d="M-3 -24 4 -2" /><path d="M6 -20l18 -16" strokeWidth="5" strokeLinecap="round" />
      <circle cx="30" cy="-44" r="1.8" className="emblem-dot" /><circle cx="-26" cy="-36" r="1.2" className="emblem-dot" />
    </g>;
    case 'health': return <g className="emblem" transform={`translate(${x} ${y})`}>
      <path d="M-16 0a16 8 0 0 0 32 0" className="emblem-base" />
      <path d="M-7 0C-7 -10 7 -14 7 -24S-7 -38 -7 -48" /><path d="M7 0C7 -10 -7 -14 -7 -24S7 -38 7 -48" />
      <path d="M-5 -8h10M-6 -18h12M-6 -30h12M-5 -40h10" className="emblem-thin" />
    </g>;
    case 'computing': return <g className="emblem" transform={`translate(${x} ${y})`}>
      {[0, 13, 26].map(level => <path key={level} d={`M0 ${-level}l22 -11 -22 -11 -22 11Z`} className="emblem-fill" />)}
      <path d="M-22 -11v-26M22 -11v-26M0 0v-26" className="emblem-thin" />
    </g>;
    case 'sustainability': return <g className="emblem" transform={`translate(${x} ${y})`}>
      <path d="M-18 0a18 9 0 0 0 36 0" className="emblem-base" />
      <path d="M0 0v-22" strokeWidth="3" />
      <circle cx="0" cy="-34" r="14" className="emblem-fill" /><circle cx="-11" cy="-26" r="9" className="emblem-fill" /><circle cx="11" cy="-25" r="10" className="emblem-fill" />
    </g>;
    case 'oceans': return <g className="emblem" transform={`translate(${x} ${y})`}>
      <path d="M-22 0a22 11 0 0 0 44 0" className="emblem-base" />
      <path d="M-22 -4c8 0 9 -18 22 -18 8 0 10 6 8 10-5-4-11 0-8 6 3 5 12 4 16 0" />
      <path d="M14 -18v-22M14 -40l8 4" className="emblem-thin" /><circle cx="14" cy="-18" r="4" className="emblem-fill" />
    </g>;
    default: return <g className="emblem" transform={`translate(${x} ${y})`}>
      <path d="M-14 0a14 7 0 0 0 28 0" className="emblem-base" />
      <path d="M0 -58 7 0H-7Z" className="emblem-fill" />
      <ellipse cx="0" cy="-30" rx="20" ry="7" className="emblem-thin" />
      <circle cx="0" cy="-62" r="2.2" className="emblem-dot" />
    </g>;
  }
}

function Pavilion({ room, index, active, onPick }) {
  const { at, door } = layout[room.id];
  const [cx, cy] = at;
  const a = HALF;
  const h = HEIGHT;
  const top = [[cx - a, cy - a, h], [cx + a, cy - a, h], [cx + a, cy + a, h], [cx - a, cy + a, h]];
  const right = [[cx + a, cy - a, 0], [cx + a, cy + a, 0], [cx + a, cy + a, h], [cx + a, cy - a, h]];
  const left = [[cx - a, cy + a, 0], [cx + a, cy + a, 0], [cx + a, cy + a, h], [cx - a, cy + a, h]];
  const corniceR = [[cx + a, cy - a, h - .22], [cx + a, cy + a, h - .22], [cx + a, cy + a, h], [cx + a, cy - a, h]];
  const corniceL = [[cx - a, cy + a, h - .22], [cx + a, cy + a, h - .22], [cx + a, cy + a, h], [cx - a, cy + a, h]];
  const doorway = archDoor(at, door);
  const frame = archDoor(at, door, 1.6, 1.12);
  const threshold = door === 'x' ? iso(cx + a + 1.1, cy, 0) : iso(cx, cy + a + 1.1, 0);
  const [rx, ry] = iso(cx, cy, h);
  // Tapping the building itself selects the room (touch screens, where the
  // labelled room buttons sit below the scene). Keyboard users have those buttons.
  return <g className={'pavilion' + (active ? ' is-active' : '')} style={{ '--room-accent': room.accent, '--i': index }} onClick={() => onPick(room.id)}>
    <ellipse className="light-pool" cx={threshold[0]} cy={threshold[1]} rx="64" ry="24" fill={`url(#pool-${room.id})`} />
    <polygon className="wall wall-left" points={pts(left)} />
    <polygon className="wall wall-right" points={pts(right)} />
    <polygon className="cornice" points={pts(corniceL)} />
    <polygon className="cornice cornice-right" points={pts(corniceR)} />
    <polygon className="roof" points={pts(top)} />
    <polygon className="door-frame" points={pts(frame)} />
    <polygon className="doorway" points={pts(doorway)} fill={`url(#door-${room.id})`} />
    <Emblem id={room.id} x={rx} y={ry - 4} />
  </g>;
}

function Hall() {
  const sides = 8;
  const ring = (radius, z) => Array.from({ length: sides }, (_, i) => {
    const angle = (i + .5) * 2 * Math.PI / sides;
    return [radius * Math.cos(angle), radius * Math.sin(angle), z];
  });
  const base = ring(3.2, 0); const baseTop = ring(3.2, .35); const wall = ring(2.6, .35); const wallTop = ring(2.6, 2.3);
  const faces = (lower, upper) => lower.map((point, i) => {
    const next = (i + 1) % sides;
    const normal = Math.cos((i + 1) * 2 * Math.PI / sides) + Math.sin((i + 1) * 2 * Math.PI / sides);
    return { normal, points: [point, lower[next], upper[next], upper[i]] };
  }).filter(face => face.normal > -.2);
  const [dx, dy] = iso(0, 0, 2.3);
  const rx = 2.6 * VIEW.unit * COS * Math.SQRT2;
  const ry = 2.6 * VIEW.unit * .5 * Math.SQRT2;
  return <g className="hall">
    {faces(base, baseTop).map((face, i) => <polygon key={'b' + i} className="hall-plinth" points={pts(face.points)} style={{ '--shade': face.normal }} />)}
    <polygon className="hall-plinth-top" points={pts(baseTop)} />
    {faces(wall, wallTop).map((face, i) => <polygon key={'w' + i} className="hall-wall" points={pts(face.points)} style={{ '--shade': face.normal }} />)}
    {faces(wall, wallTop).filter(face => face.normal > 1.2).map((face, i) => {
      const [p0, p1] = face.points;
      const mid = (k, t) => p0[k] + (p1[k] - p0[k]) * t;
      const arch = [];
      for (let step = 0; step <= 10; step++) {
        const t = .3 + .4 * step / 10;
        const lift = Math.sin(Math.PI * step / 10) * .5;
        arch.push([mid(0, t), mid(1, t), 1.45 + lift]);
      }
      return <polygon key={'d' + i} className="hall-door" points={pts([[mid(0, .3), mid(1, .3), .35], ...arch, [mid(0, .7), mid(1, .7), .35]])} />;
    })}
    <path className="hall-dome" d={`M${dx - rx} ${dy}A${rx} ${ry * 2.6} 0 0 1 ${dx + rx} ${dy}A${rx} ${ry} 0 0 1 ${dx - rx} ${dy}Z`} />
    <path className="hall-dome-rib" d={`M${dx} ${dy - ry * 2.6}Q${dx - rx * .45} ${dy - ry * 1.6} ${dx - rx * .62} ${dy + ry * .7}M${dx} ${dy - ry * 2.6}Q${dx + rx * .45} ${dy - ry * 1.6} ${dx + rx * .62} ${dy + ry * .7}M${dx} ${dy - ry * 2.6}V${dy + ry}`} />
    <ellipse className="hall-oculus" cx={dx} cy={dy - ry * 2.6 + 2} rx="13" ry="5" />
    <path className="hall-beam" d={`M${dx - 9} ${dy - ry * 2.6}L${dx - 30} ${dy - ry * 2.6 - 90}H${dx + 30}L${dx + 9} ${dy - ry * 2.6}Z`} />
  </g>;
}

function MuseumScene({ active, onPick }) {
  const platform = Array.from({ length: 8 }, (_, i) => {
    const angle = (i + .5) * Math.PI / 4;
    return [13.2 * Math.cos(angle), 13.2 * Math.sin(angle)];
  });
  const plinthFaces = platform.map((point, i) => [point, platform[(i + 1) % 8]])
    .filter(([p, q]) => (p[0] + q[0]) + (p[1] + q[1]) > 0);
  const walkways = museumRooms.map(room => {
    const [x, y] = layout[room.id].at;
    const length = Math.hypot(x, y);
    const [ux, uy] = [x / length, y / length];
    const [nx, ny] = [-uy * .7, ux * .7];
    const from = 3.1; const to = length - HALF * 1.2;
    return { id: room.id, accent: room.accent, points: [[ux * from + nx, uy * from + ny, 0], [ux * to + nx, uy * to + ny, 0], [ux * to - nx, uy * to - ny, 0], [ux * from - nx, uy * from - ny, 0]],
      line: [[ux * from, uy * from, 0], [ux * to, uy * to, 0]] };
  });
  return <svg className="museum-blueprint" viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="floor-light" cx="50%" cy="45%" r="60%">
        <stop offset="0" className="floor-light-core" /><stop offset="1" className="floor-light-edge" />
      </radialGradient>
      <linearGradient id="dome-shade" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" className="dome-hi" /><stop offset="1" className="dome-lo" />
      </linearGradient>
      <linearGradient id="beam" x1="0" x2="0" y1="1" y2="0">
        <stop offset="0" stopColor="#f6f1dc" stopOpacity=".55" /><stop offset="1" stopColor="#f6f1dc" stopOpacity="0" />
      </linearGradient>
      <filter id="soft-shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
      <clipPath id="platform-clip"><polygon points={pts(platform.map(([x, y]) => [x, y, 0]))} /></clipPath>
      {museumRooms.map(room => <React.Fragment key={room.id}>
        <linearGradient id={'door-' + room.id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={room.accent} stopOpacity=".95" /><stop offset="1" stopColor="#fff8e6" stopOpacity=".9" />
        </linearGradient>
        <radialGradient id={'pool-' + room.id}>
          <stop offset="0" stopColor={room.accent} stopOpacity=".75" /><stop offset="1" stopColor={room.accent} stopOpacity="0" />
        </radialGradient>
      </React.Fragment>)}
    </defs>
    {plinthFaces.map(([p, q], i) => <polygon key={i} className="platform-edge" points={pts([[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], -.7], [p[0], p[1], -.7]])} />)}
    <polygon className="platform" points={pts(platform.map(([x, y]) => [x, y, 0]))} />
    <polygon className="platform-glow" points={pts(platform.map(([x, y]) => [x, y, 0]))} fill="url(#floor-light)" />
    <g clipPath="url(#platform-clip)">
      {[-9, -4.5, 4.5, 9].map(offset => <React.Fragment key={offset}>
        <polyline className="floor-joint" points={pts([[offset, -14, 0], [offset, 14, 0]])} />
        <polyline className="floor-joint" points={pts([[-14, offset, 0], [14, offset, 0]])} />
      </React.Fragment>)}
      {/* Floor reflections and contact shadows */}
      {museumRooms.map(room => {
        const [cx, cy] = layout[room.id].at;
        const a = HALF;
        return <g key={room.id}>
          <polygon className="shadow" filter="url(#soft-shadow)" points={pts([[cx - a, cy - a, 0], [cx + a, cy - a, 0], [cx + a, cy + a + 1.6, 0], [cx - a, cy + a + 1.6, 0]])} />
          <g className="reflection">
            <polygon points={pts([[cx - a, cy + a, 0], [cx + a, cy + a, 0], [cx + a, cy + a, -HEIGHT * .8], [cx - a, cy + a, -HEIGHT * .8]])} />
            <polygon points={pts([[cx + a, cy - a, 0], [cx + a, cy + a, 0], [cx + a, cy + a, -HEIGHT * .8], [cx + a, cy - a, -HEIGHT * .8]])} />
          </g>
        </g>;
      })}
      <polygon className="shadow" filter="url(#soft-shadow)" points={pts([[-2.6, -2.6, 0], [2.6, -2.6, 0], [2.6, 5.4, 0], [-2.6, 5.4, 0]])} />
      {walkways.map(walk => <g key={walk.id} className={'walkway' + (active === walk.id ? ' is-active' : '')} style={{ '--room-accent': walk.accent }}>
        <polygon points={pts(walk.points)} />
        <polyline className="walkway-line" points={pts(walk.line)} />
      </g>)}
    </g>
    {depthOrder.map(id => id === 'hall' ? <Hall key="hall" />
      : <Pavilion key={id} room={museumRooms.find(room => room.id === id)} index={depthOrder.indexOf(id)} active={active === id} onPick={onPick} />)}
  </svg>;
}

// Clickable area for each pavilion, in % of the scene (matches the SVG).
function hotspot(id) {
  const [cx, cy] = layout[id].at;
  const [x] = iso(cx, cy, 0);
  const topY = iso(cx - HALF, cy - HALF, HEIGHT)[1] - 58;
  const bottomY = iso(cx + HALF, cy + HALF, 0)[1] + 8;
  return { '--x': (x / VIEW.width * 100) + '%', '--top': (topY / VIEW.height * 100) + '%', '--h': ((bottomY - topY) / VIEW.height * 100) + '%' };
}
function camera(id) {
  if (!id) return {};
  const [x, y] = iso(...layout[id].at, 0);
  return { '--cam-x': ((VIEW.cx - x) / VIEW.width * 5).toFixed(2) + '%', '--cam-y': ((VIEW.cy - y) / VIEW.height * 5).toFixed(2) + '%' };
}

export function MuseumMap({ roomId, navigate, exhibits, visited }) {
  const preview = useRef(null);
  const [hovered, setHovered] = useState(null);
  const floor = useRef(null);
  // Touch has no hover: a tap selects the room, lights it and shows its
  // projects right under the scene, keeping the chosen room button in view.
  function pickRoom(id) {
    setHovered(id);
    selectRoom(routeHref({ page: 'map', id }), { keepPosition: true });
    floor.current?.querySelector('[data-room="' + id + '"]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }
  function selectRoom(href, options) {
    navigate(href, options);
    if (matchMedia('(max-width: 850px)').matches) requestAnimationFrame(() => {
      preview.current?.focus({ preventScroll: true });
      preview.current?.scrollIntoView({ block: 'nearest' });
    });
  }
  const selected = museumRooms.find(room => room.id === roomId) ?? museumRooms[0];
  // The preview follows the room under the pointer or keyboard focus and
  // stays on it while the visitor moves to its projects.
  const shown = museumRooms.find(room => room.id === hovered) ?? selected;
  const active = hovered ?? (roomId ? selected.id : null);
  const projectsOf = room => room.exhibits.map(id => exhibits.find(exhibit => exhibit.id === id)).filter(Boolean);
  const available = projectsOf(shown);
  const count = available.filter(exhibit => visited.includes(exhibit.id)).length;
  return <section className="wrap museum-section museum-plan" aria-labelledby="map-title">
    <header className="museum-heading"><p className="eyebrow">Horizon 2046 · Le musée</p>
      <h1 id="map-title" tabIndex="-1">Plan du musée</h1>
      <p>Six salles autour du hall. Approchez une salle pour voir ses expositions, puis entrez dans celle de votre choix.</p></header>
    <div className="museum-map-layout">
      <div className="museum-scene" data-active={active ?? undefined}>
        <div className="museum-floor" ref={floor} aria-label="Salles du musée" role="group" style={camera(active)}>
          <MuseumScene active={active} onPick={pickRoom} />
          {museumRooms.map(room => {
            const rooms = projectsOf(room);
            const seen = rooms.filter(exhibit => visited.includes(exhibit.id)).length;
            return <MuseumLink key={room.id} navigate={selectRoom} keepPosition route={{ page: 'map', id: room.id }}
              data-room={room.id} className="floor-room" data-label={layout[room.id].label ?? 'bottom'} aria-current={selected.id === room.id && roomId ? 'location' : undefined} data-active={active === room.id || undefined}
              // A finger's first touch must not reshape the page before the
              // click lands, so hover follows only a mouse or keyboard focus.
              onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(room.id); }}
              onFocus={event => { if (event.target.matches(':focus-visible')) setHovered(room.id); }}
              onClick={() => setHovered(room.id)}
              style={{ '--room-accent': room.accent, ...hotspot(room.id) }}>
              <span className="floor-room-label"><RoomIcon name={room.icon} /><span>{room.title}</span>
                <small>{seen} / {rooms.length} visitée{seen > 1 ? 's' : ''}</small></span>
            </MuseumLink>;
          })}
        </div>
      </div>
      <aside className="map-preview" ref={preview} tabIndex="-1" style={{ '--gallery-accent': shown.accent }} aria-labelledby="map-preview-title">
        <div className="map-preview-body" key={shown.id}>
          <p className="eyebrow">{shown.theme}</p>
          <h2 id="map-preview-title">{shown.title}</h2>
          <p className="map-preview-intro">{shown.intro}</p>
          {available.length > 0 && <p className="museum-visit-count">
            <span className="map-meter" aria-hidden="true"><span style={{ width: (100 * count / available.length) + '%' }} /></span>
            {count} / {available.length} expositions visitées</p>}
          {!!available.length && <ul className="map-projects" aria-label={'Expositions de la salle ' + shown.title}>{available.map(exhibit => {
            const thumb = thumbnailOf(exhibit.id);
            return <li key={exhibit.id}>
              <ExhibitLink exhibit={exhibit} back={{ page: 'map', id: shown.id }} navigate={navigate} className="map-project">
                <span className="map-project-thumb" aria-hidden="true">{thumb ? <img src={thumb} alt="" loading="lazy" decoding="async" width="64" height="44" /> : <RoomIcon name={shown.icon} />}</span>
                <span className="map-project-text">
                  <span className="map-project-meta">{exhibit.year} · {labels[exhibit.kind]}{visited.includes(exhibit.id) ? ' · Visitée' : ''}</span>
                  <span className="map-project-title">{exhibit.title}</span>
                </span>
              </ExhibitLink>
            </li>;
          })}</ul>}
          {!available.length && <p className="muted">Aucune exposition dans cette salle pour le moment.</p>}
          <div className="map-preview-actions">
            {shown.open && <MuseumLink className="map-room-link" route={{ page: 'room', id: shown.id }} navigate={navigate}>Entrer dans la salle</MuseumLink>}
            <MuseumLink route={{ page: 'catalogue' }} navigate={navigate}>Rechercher dans le catalogue</MuseumLink>
          </div>
        </div>
      </aside>
    </div>
  </section>;
}
