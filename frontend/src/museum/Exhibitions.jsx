import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { museumRooms } from '../museumRooms.js';
import { exhibitChapter, exhibitsGuide, labels, narrativeChapters } from './art.js';
import { Artwork } from './Artwork.jsx';
import { ExhibitLink, MuseumLink } from './Links.jsx';
import { jumpProfile, prefersReducedMotion } from './motion.js';
import { adjacent, routeHref } from './navigation.js';
import { RoomInteraction } from './RoomInteraction.jsx';
import { TemporalClock } from './TemporalClock.jsx';
import { WebbAnnotations } from './WebbAnnotations.jsx';
import './chronosphere.css';

const displayBack = { passport: 'Retour au passeport', map: 'Retour au musée', room: 'Retour à la salle', timeline: 'Retour à la traversée', catalogue: 'Retour au catalogue' };

function TemporaryPresentation() {
  return <p className="museum-placeholder">Présentation provisoire · Illustration à venir</p>;
}

export function ExhibitSources({ sources }) {
  if (!sources?.length) return null;
  return <section className="exhibit-sources">
    <h3>Repères scientifiques</h3>
    <ul>{sources.map(([label, url]) => <li key={url}><a href={url}>{label}</a></li>)}</ul>
  </section>;
}

function CuratorialConnection({ exhibit, exhibits, back, navigate }) {
  const guide = exhibitsGuide[exhibit.id];
  const next = exhibits.find(item => item.id === guide?.next);
  if (!next) return null;
  return <aside className="museum-connection">
    <p className="eyebrow">{next.kind === 'fiction' ? 'Prolongement fictif' : 'Écho dans le musée'}</p>
    <p>{guide.legacy}</p><ExhibitLink exhibit={next} back={back} navigate={navigate}>{next.title}</ExhibitLink>
  </aside>;
}

// Temporal Jump stages, as [stage, duration in ms]. A minor jump (adjacent,
// short span) is a single short crossfade; a major jump is a staged sequence.
const MINOR_JUMP = [['shift', 280]];
const MAJOR_JUMP = [['acquire', 180], ['displace', 370], ['arrive', 300], ['reveal', 350]];

// Presentational choreography for timeline navigation. The content is always
// the current route's (the scene is keyed by stop); this only decides which
// stage of the jump is painted. One timer at a time: every new stop, and the
// unmount, cancels the running chain, so the latest navigation always wins.
function useTemporalJump(stop) {
  const [jump, setJump] = useState({ stage: 'idle', direction: 'forward' });
  const arrived = useRef(stop);
  const timer = useRef(0);

  // Layout effect: the first stage is set before the new scene is painted.
  useLayoutEffect(() => {
    const previous = arrived.current;
    if (previous.id === stop.id) return undefined;
    arrived.current = stop;
    const profile = jumpProfile(previous.year, stop.year, Math.abs(stop.index - previous.index));
    const direction = profile.direction === 'none'
      ? (stop.index < previous.index ? 'backward' : 'forward')
      : profile.direction;
    if (prefersReducedMotion()) {
      setJump({ stage: 'idle', direction });
      return undefined;
    }
    const stages = profile.major ? MAJOR_JUMP : MINOR_JUMP;
    const run = position => {
      if (position >= stages.length) {
        timer.current = 0;
        setJump(state => ({ ...state, stage: 'idle' }));
        return;
      }
      const [stage, duration] = stages[position];
      setJump({ stage, direction, major: profile.major });
      timer.current = window.setTimeout(() => run(position + 1), duration);
    };
    run(0);
    return () => {
      window.clearTimeout(timer.current);
      timer.current = 0;
    };
    // Only a change of stop starts a jump; the stop's year and index are read from it.
  }, [stop.id]);

  return jump;
}

export function TimeJourney({ route, navigate, exhibits }) {
  const { current, before, after } = adjacent(exhibits, route.id);
  const step = id => ({ page: 'timeline', id });
  const index = exhibits.indexOf(current);
  const jump = useTemporalJump({ id: current.id, year: current.year, index });
  const clockStops = exhibits.map(item => ({ id: item.id, year: item.year, title: exhibitsGuide[item.id]?.milestone ?? item.title, kind: item.kind }));
  const stopHref = useCallback(id => routeHref({ page: 'timeline', id }), []);
  const selectStop = useCallback(id => navigate(routeHref({ page: 'timeline', id }), { keepPosition: true }), [navigate]);
  const guide = exhibitsGuide[current.id];
  const chapter = exhibitChapter(current.id) ?? narrativeChapters[0];
  const firstHistorical = exhibits.find(item => item.kind !== 'fiction');
  return <section className="wrap museum-section" id="chronologie">
    <header className="museum-heading"><p className="eyebrow">2006 — 2046</p><h1>Traverser le temps</h1></header>
    <nav className="museum-chapters" aria-label="Chapitres de la traversée">
      {narrativeChapters.map(item => {
        const id = item.id ?? firstHistorical?.id;
        if (!id || !exhibits.some(exhibit => exhibit.id === id)) return null;
        return <MuseumLink key={item.period} route={step(id)} navigate={navigate} keepPosition
          aria-current={item === chapter ? 'step' : undefined}><strong>{item.period}</strong> {item.title}</MuseumLink>;
      })}
    </nav>
    <div className="era-controls">
      <button type="button" aria-disabled={!before} onClick={() => before && navigate(routeHref(step(before.id)), { keepPosition: true })}><span aria-hidden="true">← </span>Précédent</button>
      <span>{index + 1} / {exhibits.length} escales</span>
      <button type="button" aria-disabled={!after} onClick={() => after && navigate(routeHref(step(after.id)), { keepPosition: true })}>Suivant<span aria-hidden="true"> →</span></button>
    </div>
    <p className="sr" role="status">{current.year} · {labels[current.kind]} · {current.title}</p>
    <div className="chronosphere">
      <div className="chrono-instrument">
        <TemporalClock stops={clockStops} currentId={current.id} onSelect={selectStop} getHref={stopHref}
          announce={false} />
      </div>
      <article key={current.id} className={'era-scene era-' + current.kind + (chapter.id ? ' era-illustrated-future' : '')}
        data-direction={jump.direction} data-stage={jump.stage} data-jump={jump.major ? 'major' : 'minor'}>
        <div className="era-visual">
          <Artwork name={guide?.art} />
          <p className="era-year">{current.year}</p>
          <div className="era-warp" aria-hidden="true" />
          <div className="era-streaks" aria-hidden="true" />
        </div>
        <div className="era-copy">
          <p className="era-meta"><span className="status-tag" data-kind={current.kind}>{labels[current.kind]}</span>
            <span className="eyebrow">{current.topic}</span></p>
          <h2>{exhibitChapter(current.id) ? current.title : guide?.milestone ?? current.title}</h2><p className="era-summary">{current.summary}</p>
          <p className="era-why">{guide?.why ?? current.impact}</p>
          <ExhibitLink className="primary" exhibit={current} back={step(current.id)} navigate={navigate}>Entrer dans l’exposition</ExhibitLink>
        </div>
      </article>
    </div>
    <ol className="era-stops" aria-label="Escales de la frise">
      {exhibits.map(item => <li key={item.id}>
        <MuseumLink navigate={navigate} route={step(item.id)} keepPosition aria-current={current.id === item.id ? 'step' : undefined}
          className={'stop-' + item.kind}>
          <strong>{item.year}</strong><span>{exhibitsGuide[item.id]?.milestone ?? item.title}</span>
        </MuseumLink>
      </li>)}
    </ol>
    <CuratorialConnection exhibit={current} exhibits={exhibits} back={step(current.id)} navigate={navigate} />
  </section>;
}

export function MuseumRoom({ route, navigate, exhibits, visited }) {
  const room = museumRooms.find(item => item.id === route.id && item.open);
  if (!room) return <section className="wrap museum-section"><h1>Salle en préparation</h1>
    <MuseumLink navigate={navigate} route={{ page: 'map', id: route.id }}>Retour au plan</MuseumLink>
  </section>;
  const featured = exhibits.find(exhibit => exhibit.id === room.featured);
  const secondary = room.exhibits.filter(id => id !== room.featured).map(id => exhibits.find(exhibit => exhibit.id === id)).filter(Boolean);
  const openRooms = museumRooms.filter(item => item.open);
  const other = openRooms[(openRooms.indexOf(room) + 1) % openRooms.length];
  const back = { page: 'room', id: room.id };
  const connection = exhibits.find(exhibit => exhibit.id === room.connection);
  return <section className={'wrap museum-section museum-room room-' + room.id} style={{ '--gallery-accent': room.accent }}>
    <div className="museum-breadcrumb">
      <MuseumLink navigate={navigate} route={{ page: 'map', id: room.id }}>Retour au plan</MuseumLink>
      {other && <MuseumLink navigate={navigate} route={{ page: 'room', id: other.id }}>{other.title}</MuseumLink>}
    </div>
    <div className="room-arrival">
      {room.art ? <Artwork name={room.art} /> : <TemporaryPresentation />}
      <div><p className="eyebrow">{room.theme}</p><h1>{room.title}</h1><p>{room.intro}</p></div>
    </div>
    <div className="room-content">
      <div className="room-feature">
        <p className="eyebrow">À découvrir</p><h2>{featured?.title ?? room.title}</h2><p>{room.question}</p>
        {featured && <ExhibitLink className="primary" exhibit={featured} back={back} navigate={navigate}>Entrer dans l’exposition</ExhibitLink>}
        {room.id === 'oceans' && <MuseumLink href="/#oceanguard" navigate={navigate}>Inspecter OceanGuard 2046</MuseumLink>}
      </div>
      <section className="room-objects" aria-labelledby="room-objects-title">
        <h2 id="room-objects-title">Dans cette salle</h2>
        <ul className="museum-text-list">{secondary.map(exhibit => <li key={exhibit.id}>
          <ExhibitLink exhibit={exhibit} back={back} navigate={navigate}>{exhibit.title}</ExhibitLink>
          <small>{exhibit.year} · {labels[exhibit.kind]}{visited.includes(exhibit.id) ? ' · Visitée' : ''}</small>
        </li>)}</ul>
        {connection && <ExhibitLink exhibit={connection} back={back} navigate={navigate}>
          {connection.kind === 'fiction' ? 'Prolongement fictif' : 'Écho historique'} · {connection.title}
        </ExhibitLink>}
      </section>
    </div>
    <RoomInteraction key={room.id} room={room.id} />
  </section>;
}

export function ExhibitView({ route, navigate, exhibits }) {
  const exhibit = exhibits.find(item => item.id === route.id);
  const back = route.back;
  if (!exhibit) return <section className="wrap museum-section"><h1>Exposition introuvable</h1>
    <MuseumLink route={back} navigate={navigate}>{displayBack[back.page]}</MuseumLink>
  </section>;
  const guide = exhibitsGuide[exhibit.id];
  const chapter = exhibitChapter(exhibit.id);
  const contextRoom = museumRooms.find(room => room.id === back.id && ['room', 'map'].includes(back.page) && room.exhibits.includes(exhibit.id));
  const neighbours = contextRoom ? contextRoom.exhibits.map(id => exhibits.find(item => item.id === id)).filter(Boolean) : exhibits;
  const { before, after } = adjacent(neighbours, exhibit.id);

  return <article key={exhibit.id} className={'wrap museum-section exhibit-view exhibit-' + exhibit.kind}>
    <div className="museum-breadcrumb">
      <MuseumLink route={back} navigate={navigate}>{displayBack[back.page]}</MuseumLink>
      {back.page !== 'map' && <MuseumLink route={{ page: 'map' }} navigate={navigate}>Plan du musée</MuseumLink>}
    </div>
    {contextRoom && <nav className="exhibit-switcher" aria-label={'Autres expositions de la salle ' + contextRoom.title} style={{ '--room-accent': contextRoom.accent }}>
      <span className="exhibit-switcher-room">{contextRoom.title}</span>
      <ul>{neighbours.map(item => <li key={item.id}>
        <ExhibitLink exhibit={item} back={back} navigate={navigate} aria-current={item.id === exhibit.id ? 'page' : undefined}>
          <span className="exhibit-switcher-year">{item.year}</span> {item.title}
        </ExhibitLink>
      </li>)}</ul>
    </nav>}
    <header className="museum-heading"><p className="eyebrow">{exhibit.year} · {labels[exhibit.kind]} · {exhibit.topic}</p>
      <h1>{exhibit.title}</h1><p>{exhibit.summary}</p>{chapter && <p><strong>{chapter.title}</strong></p>}</header>
    {exhibit.id === 'webb' ? <WebbAnnotations annotation={route.annotation} onSelect={annotation => navigate(routeHref({ ...route, annotation }), { keepPosition: true })} /> : <Artwork name={guide?.art} className={chapter ? "exhibit-visual future-exhibit-visual" : "exhibit-visual"} />}
    <div className="exhibit-reading">
      <section><h2>{exhibit.kind === 'fiction' ? 'Le scénario imaginé' : 'Contexte'}</h2>{exhibit.body.split('\n\n').map((paragraph, index) => <p key={index}>{paragraph}</p>)}</section>
      <section><h2>Ce que cette exposition montre</h2><p>{exhibit.impact ?? guide?.why ?? exhibit.summary}</p>
        {exhibit.id === 'rivage' && <p><MuseumLink href="/#oceanguard" navigate={navigate}>Inspecter la bouée simulée</MuseumLink></p>}
        {exhibit.link && (exhibit.link[1].startsWith('#') ? <MuseumLink href={'/' + exhibit.link[1]} navigate={navigate}>{exhibit.link[0]}</MuseumLink> :
          <a href={exhibit.link[1]}>{exhibit.link[0]}</a>)}</section>
    </div>
    <ExhibitSources sources={exhibit.sources} />
    <CuratorialConnection exhibit={exhibit} exhibits={exhibits} back={back} navigate={navigate} />
    <nav className="exhibit-neighbours" aria-label="Expositions voisines">
      {before && <ExhibitLink exhibit={before} back={back} navigate={navigate}>Précédente · {before.title}</ExhibitLink>}
      {after && <ExhibitLink exhibit={after} back={back} navigate={navigate}>Suivante · {after.title}</ExhibitLink>}
    </nav>
  </article>;
}
