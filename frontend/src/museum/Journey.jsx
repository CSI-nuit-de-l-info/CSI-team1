import React, { useEffect, useRef, useState } from 'react';
import { museumRooms } from '../museumRooms.js';
import { art, conceptualScenes } from './art.js';
import { ExhibitSources } from './Exhibitions.jsx';
import { ExhibitLink, MuseumLink } from './Links.jsx';
import { RoomIcon } from './MuseumMap.jsx';
import { RoomInteraction } from './RoomInteraction.jsx';
import './rooms.css';

// Status labels shown on every exhibition: real facts and imagined futures
// must never be confused.
export const statusLabels = {
  archive: 'Réalisation historique',
  challenge: 'Archive de la Nuit de l’Info',
  fiction: 'Innovation prospective',
};

export const journeyChapters = [
  { id: 'entree', label: 'De retour du futur', period: '2046' },
  { id: 'traversee', label: 'Traversée temporelle', period: '2006–2026' },
  { id: 'salles', label: 'Les réussites de l’Humanité', period: '6 salles' },
  { id: 'laboratoires', label: 'Les laboratoires du futur', period: '2034–2046' },
  { id: 'enquete', label: 'L’enquête scientifique', period: '2046' },
  { id: 'heritage', label: 'L’Héritage 2046', period: 'Passeport' },
];

const futureScenes = { refuges: 'aquagenesis', froid: 'terrapulse', rivage: 'oceanguard' };
const roomScenes = { exploration: art.carina, oceans: art.coast, future: conceptualScenes.aquagenesis };
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Disclosure for imagined futures and their conceptual images (unresolved
// provenance): always visible, always outside the picture.
const futureStatus = 'Futur hypothétique';
const futureIllustration = futureStatus + ' · illustration conceptuelle';

// One decorative instrument drawing per room. Shared grammar: same frame,
// same registration marks, strokes only, room light on the lines.
const contour = 'M60 62C60 30 110 22 140 30C175 40 190 55 182 78C172 100 120 104 92 96C70 90 60 80 60 62Z';
const scaled = k => 'translate(122 63) scale(' + k + ') translate(-122 -63)';
const motifs = {
  exploration: <>
    <g className="motif-faint">
      <ellipse cx="160" cy="62" rx="128" ry="34" transform="rotate(-8 160 62)" />
      <ellipse cx="160" cy="62" rx="86" ry="22" transform="rotate(-8 160 62)" />
      <ellipse cx="160" cy="62" rx="44" ry="11" transform="rotate(-8 160 62)" />
      <path d="M160 62 254 27" strokeDasharray="2 4" />
    </g>
    <circle cx="160" cy="62" r="5" />
    <circle cx="254" cy="27" r="9" />
    <path d="M254 11v9m0 14v9m-16-16h9m14 0h9" />
    <circle className="motif-mark" cx="254" cy="27" r="1.8" />
  </>,
  health: <>
    <g className="motif-faint">
      <path d="M70 104h140l40-30H110Z" />
      <path d="M88 90h140l40-30H128Z" />
      <path d="M200 58v44" strokeDasharray="2 4" />
    </g>
    <path d="M106 76h140l40-30H146Z" />
    <ellipse cx="200" cy="61" rx="13" ry="7" /><ellipse cx="200" cy="61" rx="4" ry="2.2" />
    <ellipse cx="232" cy="55" rx="9" ry="5" /><ellipse cx="170" cy="66" rx="8" ry="4.5" />
    <ellipse className="motif-faint" cx="218" cy="68" rx="6" ry="3.4" />
    <path className="motif-faint" d="M182 52a24 14 0 0 1 36 0" />
  </>,
  computing: <>
    <g className="motif-faint">
      <path d="M40 82 92 40M92 40 122 92M92 40 172 56M122 92 212 96M172 56 212 96M212 96 286 70M92 40 242 34" />
      <circle cx="92" cy="40" r="5" /><circle cx="212" cy="96" r="5" />
    </g>
    <path className="motif-path" d="M40 82 122 92 172 56 242 34 286 70" />
    <circle cx="40" cy="82" r="5" /><circle cx="122" cy="92" r="5" /><circle cx="172" cy="56" r="5" />
    <circle cx="242" cy="34" r="5" /><circle cx="286" cy="70" r="7" /><circle className="motif-mark" cx="286" cy="70" r="2" />
  </>,
  sustainability: <>
    <g className="motif-faint">
      <path d={contour} transform={scaled(1.35)} />
      <path d={contour} transform={scaled(.65)} />
      <path d={contour} transform={scaled(.35)} />
    </g>
    <path d={contour} />
    <path d="M196 44h62m-8-6 8 6-8 6M200 64h76m-8-6 8 6-8 6M196 84h58m-8-6 8 6-8 6" />
  </>,
  oceans: <>
    <g className="motif-faint">
      <path d="M150 0c-10 18 8 30-4 44s10 26 0 40-6 26-14 36" transform="translate(26 0)" strokeDasharray="5 5" />
      <path d="M150 0c-10 18 8 30-4 44s10 26 0 40-6 26-14 36" transform="translate(58 0)" strokeDasharray="2 6" />
      <path d="M146 62H306" strokeDasharray="1 5" />
    </g>
    <path d="M150 0c-10 18 8 30-4 44s10 26 0 40-6 26-14 36" />
    <path d="M190 62v-8m34 8v-14m34 14v-10m34 10v-18" />
    <circle className="motif-mark" cx="190" cy="62" r="2.4" /><circle className="motif-mark" cx="224" cy="62" r="2.4" />
    <circle className="motif-mark" cx="258" cy="62" r="2.4" /><circle className="motif-mark" cx="292" cy="62" r="2.4" />
  </>,
  future: <>
    <g className="motif-faint">
      <path d="M160 38-120 120M160 38-40 120M160 38 40 120M160 38 120 120M160 38 200 120M160 38 280 120M160 38 360 120M160 38 440 120" />
      <path d="M0 44h320M0 52h320M0 64h320M0 82h320M0 108h320" />
    </g>
    <path d="M0 38h320" />
    <path d="M160 32l5 6-5 6-5-6Z" />
  </>,
};

function RoomMotif({ id }) {
  if (!motifs[id]) return null;
  return <svg className="room-motif" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <path className="motif-frame" d="M6 16V6h10M304 6h10v10M314 104v10h-10M16 114H6v-10" />
    <g className="motif-lines">{motifs[id]}</g>
  </svg>;
}

// Projection reveal for a plate: only hidden once an observer is attached and
// motion is allowed; plates already on screen never move.
function useProjection() {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || reducedMotion() || !('IntersectionObserver' in window)) return;
    const box = element.getBoundingClientRect();
    if (box.top < innerHeight && box.bottom > 0) return;
    element.dataset.projection = 'pending';
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      element.dataset.projection = 'shown';
      observer.disconnect();
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (element.dataset.projection === 'pending') delete element.dataset.projection;
    };
  }, []);
  return ref;
}

export function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  target.focus({ preventScroll: true });
}

// Progressive reveal of [data-reveal] elements. Content is visible by default
// (no JavaScript, reduced motion); motion is only added when allowed.
export function useReveal(dependency) {
  useEffect(() => {
    if (reducedMotion() || !('IntersectionObserver' in window)) return;
    const pending = [...document.querySelectorAll('[data-reveal]:not([data-revealed])')];
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.dataset.revealed = '';
      observer.unobserve(entry.target);
    }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    pending.forEach(element => {
      const box = element.getBoundingClientRect();
      if (box.top < innerHeight && box.bottom > 0) element.dataset.revealed = '';
      else { element.dataset.hidden = ''; observer.observe(element); }
    });
    return () => observer.disconnect();
  }, [dependency]);
}

export function InlineExhibit({ exhibit, visited, onVisit, navigate, back, compact = false }) {
  return <details className="inline-exhibit" data-kind={exhibit.kind} onToggle={event => { if (event.currentTarget.open) onVisit(exhibit.id); }}>
    <summary>
      <span className="inline-exhibit-year">{exhibit.year}</span>
      <span className="inline-exhibit-heading">
        <span className="inline-exhibit-status">{statusLabels[exhibit.kind]} · {exhibit.topic}{visited ? ' · Visitée' : ''}</span>
        <strong>{exhibit.title}</strong>
        {!compact && <span className="inline-exhibit-summary">{exhibit.summary}</span>}
      </span>
      <span className="inline-exhibit-toggle" aria-hidden="true" />
    </summary>
    <div className="inline-exhibit-body">
      <p>{exhibit.body}</p>
      {exhibit.impact && <p className="inline-exhibit-impact"><strong>Ce que cela a changé</strong> {exhibit.impact}</p>}
      <ExhibitSources sources={exhibit.sources} />
      <ExhibitLink exhibit={exhibit} back={back} navigate={navigate} className="inline-exhibit-more">Exposition complète et activités</ExhibitLink>
    </div>
  </details>;
}

export function Chronicle({ exhibits, visited, onVisit, navigate, onOpenArchive, archives }) {
  const real = exhibits.filter(exhibit => exhibit.year <= 2026 && (archives || exhibit.kind !== 'challenge'));
  return <section className="journey-chapter chronicle" id="traversee" tabIndex="-1" aria-labelledby="traversee-title">
    <div className="wrap">
      <header className="chapter-heading" data-reveal>
        <p className="eyebrow">Chapitre I · 2006–2026</p>
        <h2 id="traversee-title">Traversée temporelle</h2>
        <p>Vingt ans de découvertes réelles, sourcées et datées. Ouvrez une date pour lire l’exposition sans quitter le parcours.</p>
      </header>
      <ol className="chronicle-line">{real.map(exhibit => <li key={exhibit.id} data-reveal data-kind={exhibit.kind}>
        <span className="chronicle-node" aria-hidden="true" />
        <InlineExhibit exhibit={exhibit} visited={visited.includes(exhibit.id)} onVisit={onVisit} navigate={navigate} back={{ page: 'timeline', id: exhibit.id }} />
        {exhibit.kind === 'challenge' && <button type="button" className="chronicle-archive" onClick={() => onOpenArchive(exhibit.id)}>
          Ouvrir l’atelier commémoratif {exhibit.year}
        </button>}
      </li>)}</ol>
    </div>
  </section>;
}

function RoomCard({ room, count, total, selected, onSelect }) {
  const scene = roomScenes[room.id];
  return <li data-reveal>
    <button type="button" className="gallery-door" aria-expanded={selected} aria-controls="gallery-room-panel"
      style={{ '--room-accent': room.accent, '--room-art': scene ? 'url(' + scene.src + ')' : 'none' }} onClick={() => onSelect(selected ? null : room.id)}>
      <span className="gallery-door-plate" aria-hidden="true"><RoomMotif id={room.id} /></span>
      <span className="gallery-door-art" aria-hidden="true"><RoomIcon name={room.icon} /></span>
      <span className="gallery-door-theme">{room.theme}</span>
      {room.id === 'future' && <span className="status-tag" data-kind="future">{futureStatus}</span>}
      <strong className="gallery-door-title">{room.title}</strong>
      <span className="gallery-door-question">{room.question}</span>
      <span className="gallery-door-progress">
        <span className="gallery-door-meter" aria-hidden="true"><span style={{ width: total ? (100 * count / total) + '%' : 0 }} /></span>
        {count} / {total} visitée{count > 1 ? 's' : ''}
      </span>
    </button>
  </li>;
}

function RoomPanel({ room, exhibits, visited, onVisit, navigate, onClose }) {
  const items = room.exhibits.map(id => exhibits.find(exhibit => exhibit.id === id)).filter(Boolean);
  const featured = items.find(exhibit => exhibit.id === room.featured) ?? items[0];
  const scene = roomScenes[room.id];
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [room.id]);
  return <div className={'gallery-room room-' + room.id} key={room.id} style={{ '--room-accent': room.accent }}>
    <header className="gallery-room-head">
      {scene && <img src={scene.src} alt="" loading="lazy" decoding="async" />}
      <div>
        <RoomMotif id={room.id} />
        <p className="eyebrow">{room.theme}</p>
        {room.id === 'future' && <p className="gallery-room-status"><span className="status-tag" data-kind="future">{futureIllustration}</span></p>}
        <h3 id="gallery-room-title" tabIndex="-1" ref={heading}>{room.title}</h3>
        <p>{room.intro}</p>
        <div className="gallery-room-actions">
          {featured && <ExhibitLink className="primary" exhibit={featured} back={{ page: 'room', id: room.id }} navigate={navigate}>Exposition phare : {featured.title}</ExhibitLink>}
          <MuseumLink route={{ page: 'room', id: room.id }} navigate={navigate}>Plein écran</MuseumLink>
          <button type="button" onClick={onClose}>Fermer la salle</button>
        </div>
      </div>
    </header>
    <div className="gallery-room-body">
      <div className="gallery-room-exhibits">{items.map(exhibit => <InlineExhibit key={exhibit.id} exhibit={exhibit} compact
        visited={visited.includes(exhibit.id)} onVisit={onVisit} navigate={navigate} back={{ page: 'room', id: room.id }} />)}</div>
      <RoomInteraction key={room.id} room={room.id} />
    </div>
  </div>;
}

export function MuseumGalleries({ exhibits, visited, selected, onSelect, onVisit, navigate, archives }) {
  const rooms = museumRooms.filter(room => room.open);
  const room = rooms.find(item => item.id === selected);
  const available = id => exhibits.some(exhibit => exhibit.id === id) && (archives || !['namib', 'surf'].includes(id));
  return <section className="journey-chapter galleries" id="salles" tabIndex="-1" aria-labelledby="salles-title">
    <div className="wrap">
      <header className="chapter-heading" data-reveal>
        <p className="eyebrow">Chapitre II · Les six salles</p>
        <h2 id="salles-title">Les réussites de l’Humanité</h2>
        <p>Chaque salle rassemble une question scientifique, ses découvertes et une expérience à manipuler. Elle s’ouvre ici même.</p>
      </header>
      <ul className="gallery-doors">{rooms.map(item => {
        const ids = item.exhibits.filter(available);
        return <RoomCard key={item.id} room={{ ...item, exhibits: ids }} total={ids.length}
          count={ids.filter(id => visited.includes(id)).length} selected={selected === item.id} onSelect={onSelect} />;
      })}</ul>
      <div id="gallery-room-panel" className="gallery-room-panel" role="region" aria-labelledby={room ? 'gallery-room-title' : undefined} hidden={!room}>
        {room && <RoomPanel room={{ ...room, exhibits: room.exhibits.filter(available) }} exhibits={exhibits} visited={visited}
          onVisit={onVisit} navigate={navigate} onClose={() => onSelect(null)} />}
      </div>
    </div>
  </section>;
}

export function FutureLabs({ exhibits, visited, onVisit, navigate }) {
  const labs = exhibits.filter(exhibit => exhibit.kind === 'fiction');
  return <section className="journey-chapter labs" id="laboratoires" tabIndex="-1" aria-labelledby="labs-title">
    <div className="wrap">
      <header className="chapter-heading" data-reveal>
        <p className="eyebrow">Chapitre III · 2034–2046 · Fictions prospectives</p>
        <h2 id="labs-title">Les laboratoires du futur</h2>
        <p>Trois inventions imaginées, inspirées de recherches réelles. Ce sont des continuités possibles, pas des faits : leurs limites sont indiquées.</p>
      </header>
      <div className="labs-grid">{labs.map(exhibit => <LabPlate key={exhibit.id} exhibit={exhibit}
        visited={visited} onVisit={onVisit} navigate={navigate} />)}</div>
    </div>
  </section>;
}

function LabPlate({ exhibit, visited, onVisit, navigate }) {
  const scene = conceptualScenes[futureScenes[exhibit.id]];
  const plate = useProjection();
  return <article className="lab-card" ref={plate}>
    {scene && <figure className="lab-card-figure">
      <img src={scene.src} alt={scene.alt} loading="lazy" decoding="async" />
      <figcaption className="lab-card-disclosure"><span className="status-tag" data-kind="future">{futureIllustration}</span></figcaption>
    </figure>}
    {!scene && <p className="lab-card-disclosure"><span className="status-tag" data-kind="future">{futureStatus}</span></p>}
    <div className="lab-card-copy">
      <p className="lab-card-year"><span>{exhibit.year}</span> {statusLabels.fiction}</p>
      <h3>{exhibit.title}</h3>
      <p>{exhibit.summary}</p>
      <div className="lab-card-actions">
        {exhibit.id === 'rivage'
          ? <MuseumLink className="primary" href="/#maquette" navigate={navigate}>Piloter OceanGuard ici</MuseumLink>
          : <ExhibitLink className="primary" exhibit={exhibit} back={{ page: 'home' }} navigate={navigate}>Entrer dans le laboratoire</ExhibitLink>}
      </div>
      <InlineExhibit exhibit={exhibit} compact visited={visited.includes(exhibit.id)} onVisit={onVisit} navigate={navigate} back={{ page: 'home' }} />
    </div>
  </article>;
}

export function JourneyRail({ active }) {
  const [current, setCurrent] = useState(journeyChapters[0].id);
  useEffect(() => {
    if (!active || !('IntersectionObserver' in window)) return;
    const visible = new Map();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => visible.set(entry.target.id, entry.isIntersecting ? entry.boundingClientRect.top : null));
      const shown = journeyChapters.filter(chapter => Number.isFinite(visible.get(chapter.id)));
      if (shown.length) setCurrent(shown[shown.length - 1].id);
    }, { rootMargin: '-35% 0px -55% 0px' });
    journeyChapters.forEach(chapter => {
      const element = document.getElementById(chapter.id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [active]);
  if (!active) return null;
  return <nav className="journey-rail" aria-label="Chapitres du parcours">
    <ol>{journeyChapters.map((chapter, index) => <li key={chapter.id}>
      <a href={'#' + chapter.id} aria-current={current === chapter.id ? 'step' : undefined}
        onClick={event => { event.preventDefault(); scrollToSection(chapter.id); }}>
        <span className="journey-rail-dot" aria-hidden="true">{index + 1}</span>
        <span className="journey-rail-label"><strong>{chapter.label}</strong><small>{chapter.period}</small></span>
      </a>
    </li>)}</ol>
  </nav>;
}
