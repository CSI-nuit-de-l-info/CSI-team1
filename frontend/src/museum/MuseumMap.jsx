import React, { useRef } from 'react';
import { museumRooms } from '../museumRooms.js';
import { ExhibitLink, MuseumLink } from './Links.jsx';

const chambers = [
  '55,42 238,42 270,77 270,154 222,199 89,199 42,157 42,76',
  '286,24 474,24 497,49 497,134 462,168 298,168 263,134 263,49',
  '522,42 705,42 718,76 718,157 671,199 538,199 490,154 490,77',
  '89,301 222,301 270,346 270,423 238,458 55,458 42,424 42,343',
  '298,332 462,332 497,366 497,451 474,476 286,476 263,451 263,366',
  '538,301 671,301 718,343 718,424 705,458 522,458 490,423 490,346',
];
const passages = 'M380 250L153 116m227 134V80m0 170 227-134M380 250 153 384m227-134v170m0-170 227 134';
// Instrument graduations along the sheet edge (decorative, no measured scale).
const planTicks = Array.from({ length: 37 }, (_, i) => 'M' + (20 + i * 20) + ' 16v' + (i % 5 ? 4 : 9) + 'M' + (20 + i * 20) + ' 484v-' + (i % 5 ? 4 : 9)).join('')
  + Array.from({ length: 23 }, (_, i) => 'M16 ' + (30 + i * 20) + 'h' + (i % 5 ? 4 : 9) + 'M744 ' + (30 + i * 20) + 'h-' + (i % 5 ? 4 : 9)).join('');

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

export function MuseumMap({ roomId, navigate, exhibits, visited }) {
  const preview = useRef(null);
  function selectRoom(href, options) {
    navigate(href, options);
    if (matchMedia('(max-width: 850px)').matches) requestAnimationFrame(() => {
      preview.current?.focus({ preventScroll: true });
      preview.current?.scrollIntoView({ block: 'nearest' });
    });
  }
  const selected = museumRooms.find(room => room.id === roomId) ?? museumRooms[0];
  const available = selected.exhibits.map(id => exhibits.find(exhibit => exhibit.id === id)).filter(Boolean);
  const count = available.filter(exhibit => visited.includes(exhibit.id)).length;
  return <section className="wrap museum-section">
    <header className="museum-heading"><p className="eyebrow">Six salles ouvertes</p>
      <h1>Plan du musée</h1><p>Choisissez une salle pour découvrir ce qui vous y attend.</p></header>
    <div className="museum-map-layout">
      <div className="museum-floor" aria-label="Salles du musée" role="group">
        <svg className="museum-blueprint" viewBox="0 0 760 500" aria-hidden="true">
          <defs><pattern id="floor-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path className="plan-grid-line" d="M 20 0 L 0 0 0 20" />
          </pattern></defs>
          <path className="plan-sheet" d="M16 16h728v468H16z" fill="url(#floor-grid)" />
          <path className="plan-ticks" d={planTicks} />
          <path className="plan-registration" d="M24 36V24h12M724 24h12v12M736 464v12h-12M36 476H24v-12" />
          <path className="museum-passages" d={passages} />
          <path className="museum-passage-axis" d={passages} />
          {museumRooms.map((room, index) => <g key={room.id}>
            <polygon points={chambers[index]} style={{ '--room-accent': room.accent }} className={selected.id === room.id ? 'chamber is-selected' : 'chamber'} />
            <polyline points={chambers[index]} className="chamber-inside" style={{ '--room-accent': room.accent }} />
          </g>)}
          <polygon className="chamber-selection" points={chambers[Math.max(0, museumRooms.indexOf(selected))]} />
          <path className="plan-hall" d="M335 189H425L449 213V287L425 311H335L311 287V213Z" />
          <path className="plan-hall-mark" d="M380 210l7 15 15 7-15 7-7 15-7-15-15-7 15-7Z" />
          <text className="plan-hall-label" x="380" y="278" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="2">HALL</text>
        </svg>
        {museumRooms.map(room => <MuseumLink key={room.id} navigate={selectRoom} keepPosition route={{ page: 'map', id: room.id }}
          className="floor-room" aria-current={selected.id === room.id ? 'location' : undefined}
          style={{ '--room-accent': room.accent, '--x': room.point[0] + '%', '--y': room.point[1] + '%' }}>
          <RoomIcon name={room.icon} /><span>{room.title}</span><small>{room.open ? room.exhibits.filter(id => visited.includes(id)).length + ' / ' + room.exhibits.length + ' visitées' : 'En préparation'}</small>
        </MuseumLink>)}
      </div>
      <aside className="map-preview" ref={preview} tabIndex="-1" style={{ '--gallery-accent': selected.accent }} aria-live="polite">
        <p className="eyebrow">{selected.open ? 'Salle ouverte' : 'Salle en préparation'}</p>
        <h2>{selected.title}</h2><p>{selected.intro}</p>
        {available.length > 0 && <p className="museum-visit-count">{count} / {available.length} expositions visitées</p>}
        {selected.open && <MuseumLink className="primary" route={{ page: 'room', id: selected.id }} navigate={navigate}>Entrer dans la salle</MuseumLink>}
        {!!available.length && <ul className="museum-text-list">{available.map(exhibit => <li key={exhibit.id}>
          <ExhibitLink exhibit={exhibit} back={selected.open ? { page: 'room', id: selected.id } : { page: 'map', id: selected.id }} navigate={navigate}>{exhibit.title}</ExhibitLink>
        </li>)}</ul>}
        {!available.length && <p className="muted">Aucune exposition dans cette salle pour le moment.</p>}
        <MuseumLink route={{ page: 'catalogue' }} navigate={navigate}>Rechercher dans le catalogue</MuseumLink>
      </aside>
    </div>
  </section>;
}
