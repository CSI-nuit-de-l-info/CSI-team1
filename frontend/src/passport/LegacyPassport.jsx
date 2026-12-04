import React, { useEffect, useState } from 'react';
import { modes } from '../device/deviceSimulation.js';
import { MissionEvidence } from '../mission/Mission.jsx';
import { ExhibitLink, MuseumLink } from '../museum/Links.jsx';
import { RoomIcon } from '../museum/MuseumMap.jsx';
import { evidenceLabels } from '../mission/evidence.js';
import { summarizePassport } from './summary.js';

const passportRoute = { page: 'passport' };
const activityLabels = { done: 'Accomplie', started: 'En cours', pending: 'À faire' };
const activitySymbols = { namib: 'orbit', surf: 'wave', oceanguard: 'compute', enquete: 'future' };
// Stamps imprint once per page session, the first time the passport is shown.
let imprinted = false;
const locations = { namib: 'Défi historique · 2018', surf: 'Défi historique · 2020', oceanguard: 'Simulation · 2046', enquete: 'Scénario fictif · 2046' };

function ExplorationSeal({ count, total, ready }) {
  return <div className="legacy-seal">
    <svg viewBox="0 0 200 200" fill="none" aria-hidden="true">
      <circle cx="100" cy="100" r="96" stroke="currentColor" strokeOpacity=".4" strokeDasharray="1 5" />
      <circle cx="100" cy="100" r="82" stroke="currentColor" strokeOpacity=".25" strokeWidth="8" />
      <circle cx="100" cy="100" r="82" pathLength="100" stroke="currentColor" strokeWidth="9" strokeLinecap="round"
        strokeDasharray={total && count ? (100 * count / total) + ' 100' : '0 101'} opacity={count ? 1 : 0} transform="rotate(-90 100 100)" />
      <circle cx="100" cy="100" r="68" stroke="currentColor" strokeOpacity=".47" />
      <path d="M100 6v10m0 168v10M6 100h10m168 0h10" stroke="currentColor" />
    </svg>
    <div><strong>{ready ? count + ' / ' + total : '—'}</strong><span>Expositions visitées</span></div>
  </div>;
}

function RoomLedger({ rooms, navigate }) {
  return <ol className="legacy-rooms">{rooms.map(room => <li key={room.id} style={{ '--stamp-color': room.accent }}>
    <span className="legacy-stamp" data-earned={room.total > 0 && room.count === room.total}><RoomIcon name={room.icon} /></span>
    <div><MuseumLink route={{ page: 'room', id: room.id }} navigate={navigate}>{room.title}</MuseumLink>
      <span>{room.total ? room.count + ' / ' + room.total + ' visitées' : 'Archives indisponibles'}</span>
      {room.total > 0 && <progress aria-label={room.title} value={room.count} max={room.total} />}
    </div>
  </li>)}</ol>;
}

function ExhibitLedger({ exhibits, navigate, empty, state = 'pending', latest }) {
  return exhibits.length ? <ol className="legacy-exhibits" data-state={state}>{exhibits.map(exhibit => <li key={exhibit.id} data-latest={exhibit.id === latest || undefined}>
    <span className="legacy-mark" aria-hidden="true" />
    <span className="legacy-year">{exhibit.year}</span> <ExhibitLink exhibit={exhibit} back={passportRoute} navigate={navigate}>{exhibit.title}</ExhibitLink>
    {exhibit.id === latest && <span className="legacy-latest">Dernière ouverture</span>}
  </li>)}</ol> : <p className="legacy-empty">{empty}</p>;
}

// Decorative year axis of the collection; the exhibit ledgers stay the source of truth.
function MemoryConstellation({ exhibits, visited }) {
  const dated = exhibits.filter(exhibit => Number.isFinite(Number(exhibit.year)));
  if (!dated.length) return null;
  const years = dated.map(exhibit => Number(exhibit.year));
  const first = Math.min(...years), last = Math.max(...years), span = Math.max(1, last - first);
  const place = year => 24 + 952 * (year - first) / span;
  const seen = new Set(visited.map(exhibit => exhibit.id));
  const levels = {};
  const points = dated.map(exhibit => {
    const year = Number(exhibit.year);
    levels[year] = (levels[year] ?? -1) + 1;
    return { id: exhibit.id, x: place(year), y: 58 - levels[year] * 18, on: seen.has(exhibit.id) };
  });
  const lit = points.filter(point => point.on).sort((a, b) => a.x - b.x);
  const decades = [];
  for (let year = Math.ceil(first / 10) * 10; year <= last; year += 10) decades.push(year);
  return <svg className="legacy-constellation" viewBox="0 0 1000 100" aria-hidden="true" focusable="false">
    <line className="legacy-axis" x1="24" x2="976" y1="78" y2="78" />
    {decades.map(year => <g key={year}>
      <line className="legacy-axis" x1={place(year)} x2={place(year)} y1="73" y2="83" />
      <text x={place(year)} y="98" textAnchor="middle">{year}</text>
    </g>)}
    {lit.length > 1 && <polyline className="legacy-thread" points={lit.map(point => point.x + ',' + point.y).join(' ')} />}
    {points.map(point => <circle key={point.id} className={point.on ? 'legacy-star is-on' : 'legacy-star'} cx={point.x} cy={point.y} r={point.on ? 5.5 : 3.5} />)}
  </svg>;
}

function DecisionJournal({ journal }) {
  return <ol className="legacy-decisions">{journal.map(item => <li key={item.sequence}>
    <h4>{item.stage}</h4><p><strong>Décision</strong> {item.choice}</p>
    <p><strong>Publication fictive</strong> {item.wording}</p>
    <p><strong>Conséquence dans le scénario</strong> {item.consequence}</p>
    <p>{item.reasoning}</p><p><strong>Alternative à explorer</strong> {item.alternative}</p>
    <h5>Pièces disponibles à cette décision</h5>
    <ul>{item.evidence.map(piece => <li key={piece.id}>
      <strong>{evidenceLabels[piece.status] ?? 'Fiction'} · {piece.source}</strong>
      {(piece.timestamp || piece.location) && <p>{[piece.timestamp, piece.location].filter(Boolean).join(' · ')}</p>}
      <p>{piece.description}</p><p>{piece.limitations}</p>
      {piece.assessment && <p>{piece.assessment}</p>}
    </li>)}</ul>
  </li>)}</ol>;
}

export function LegacyPassport({ visitor, exhibits, passport, mission, catalogueReady, navigate, onMission, onStandalone }) {
  const summary = summarizePassport(exhibits, passport, mission);
  const { activities, discoveries, remaining, rooms, namib, observation, device, journal, completed, guidedComplete, standalone, legacy, suggestions } = summary;
  const activeDecision = journal.at(-1);
  const standaloneTitle = standalone?.history.at(-1).ending;
  const standaloneLabel = standalone ? 'Terminée' : legacy ? 'Ancien résultat · mode indéterminé' : 'Aucun résultat enregistré';
  const guidedLabel = guidedComplete ? 'Terminée' : completed ? 'En cours' : 'À commencer';
  const currentActivity = activities.find(activity => activity.status !== 'done')?.id;
  const [imprint] = useState(() => !imprinted);
  useEffect(() => { imprinted = true; }, []);
  return <article className="legacy-passport wrap" aria-labelledby="legacy-title" data-imprint={imprint || undefined}>
    <header className="legacy-cover">
      <div><p className="eyebrow">Horizon 2046 · Registre du musée{visitor && <> · <span className="legacy-holder">Titulaire : {visitor}</span></>}</p><h1 id="legacy-title">Passeport<br />des héritages</h1>
        <p>Votre parcours à travers les découvertes et les décisions qui façonnent l’atlas du futur.</p></div>
      <ExplorationSeal count={discoveries.length} total={exhibits.length} ready={catalogueReady} />
    </header>
    <div className="legacy-actions">
      <button className="primary" type="button" onClick={() => window.print()}>Imprimer mon rapport / PDF</button>
      <a href="#legacy-mission">Aller à la mission</a>
      <a href="#legacy-next">Voir les prochaines pistes</a>
    </div>
    <p className="legacy-privacy">{visitor ? 'Ce rapport est synchronisé avec votre compte et généré sur cet appareil.' : 'Ce rapport est généré sur cet appareil.'} Une impression ou un PDF peut contenir vos observations personnelles. Les conséquences décrites appartiennent au scénario pédagogique.</p>
    <dl className="legacy-index">
      <div><dt>Exploration du musée</dt><dd>{catalogueReady ? discoveries.length + ' visitées · ' + remaining.length + ' restantes' : 'Chargement ou indisponibilité des archives'}</dd></div>
      <div><dt>Enquête autonome</dt><dd>{standaloneLabel}</dd></div>
      <div><dt>Mission guidée</dt><dd>{guidedLabel} · {completed} / {activities.length} activités</dd></div>
    </dl>

    <section className="legacy-spread" aria-labelledby="legacy-collections">
      <h2 id="legacy-collections">Carnet d’exploration</h2>
      <RoomLedger rooms={rooms} navigate={navigate} />
      {catalogueReady && exhibits.length > 0 && <MemoryConstellation exhibits={exhibits} visited={discoveries} />}
      <div className="legacy-columns"><section><h3>Expositions visitées</h3>
        <p>{visitor ? 'Dans l’ordre de première ouverture, selon votre compte.' : 'Dans l’ordre de première ouverture, selon l’historique de ce navigateur.'}</p>
        <ExhibitLedger exhibits={discoveries} navigate={navigate} state="visited" latest={discoveries.at(-1)?.id} empty="Aucune exposition disponible n’a été ouverte." />
      </section><section><h3>Expositions à découvrir</h3>
        <ExhibitLedger exhibits={remaining} navigate={navigate} empty={catalogueReady && exhibits.length ? 'Toutes les expositions disponibles ont été ouvertes.' : 'Archives indisponibles.'} />
      </section></div>
    </section>

    <section className="legacy-spread" id="legacy-mission" tabIndex="-1" aria-labelledby="legacy-mission-title">
      <h2 id="legacy-mission-title">Journal de la mission guidée</h2>
      <p>Les étapes suivent l’ordre de la mission. Les dates des pièces désignent leur collecte ou leur sélection dans le scénario.</p>
      <ol className="legacy-trail">{activities.map(activity => <li key={activity.id} data-status={activity.status} data-current={activity.id === currentActivity || undefined}>
        <div className="legacy-log-mark"><span className="legacy-stamp" data-earned={activity.status === 'done'}><RoomIcon name={activitySymbols[activity.id]} /></span>
          <span className="legacy-log-year" aria-hidden="true">{locations[activity.id].slice(-4)}</span></div>
        <div>
          <p className="eyebrow">{locations[activity.id]} · {activityLabels[activity.status]}</p>
          <h3>{activity.title}</h3>
          {activity.id === 'namib' && namib && <><p><strong>Décision</strong> {namib.label}</p><p>{namib.feedback}</p>
            <p><strong>Autre décision à essayer</strong> {namib.alternative}</p></>}
          {activity.id === 'surf' && observation && <MissionEvidence evidence={observation} />}
          {activity.id === 'oceanguard' && device && <><MissionEvidence evidence={device.evidence} />
            <p><strong>Configuration enregistrée</strong> Mode {modes[device.config.mode].label} · envoi toutes les {device.config.reportEvery} min · {device.config.weather === 'storm' ? 'tempête' : 'temps calme'} · {device.config.connected ? 'liaison active' : 'liaison coupée'}</p>
            <p>Sélection horodatée {device.evidence.timestamp}.</p></>}
          {activity.id === 'enquete' && activeDecision && <>
            <p><strong>{guidedComplete ? 'Issue du scénario' : 'Dernière publication enregistrée'}</strong> {activeDecision.ending ?? activeDecision.stage}</p>
            <DecisionJournal journal={journal} />
          </>}
        </div>
      </li>)}</ol>
      <button className={'legacy-screen-only legacy-resume' + (guidedComplete ? '' : ' primary')} type="button" onClick={onMission}>{guidedComplete ? 'Revoir la mission guidée' : completed ? 'Reprendre la mission guidée' : 'Commencer la mission guidée'}</button>
    </section>
    <section className="legacy-spread" aria-labelledby="legacy-independent">
      <h2 id="legacy-independent">Enquête autonome</h2>
      {standalone ? <><p><strong>Dernière enquête autonome terminée</strong> · {standaloneTitle}</p>
        <DecisionJournal journal={standalone.history} /></> : <p>{standaloneLabel}. {legacy && 'Cette ancienne sauvegarde ne précise ni le mode ni les décisions.'}</p>}
      <button className="legacy-screen-only" type="button" onClick={onStandalone}>Ouvrir l’enquête autonome</button>
    </section>
    <section className="legacy-spread" id="legacy-next" tabIndex="-1" aria-labelledby="legacy-next-title">
      <h2 id="legacy-next-title">Pistes pour la suite</h2>
      {namib && <p>{namib.feedback}</p>}
      {observation && <p>Comparez le lieu et la date de votre observation avec ceux du scénario avant de rapprocher les pièces.</p>}
      {device && <p>{device.evidence.type === 'reporting-gap' ? 'Votre dossier contient une coupure de transmission. Comparez-la à un relevé récent pour voir ce que la publication peut préciser.' : 'Vous avez retenu une mesure simulée. Essayez une interruption de liaison pour observer les limites d’un relevé qui vieillit.'}</p>}
      {(activeDecision || standalone) && <p><strong>Autre piste pour l’atlas</strong> {(activeDecision ?? standalone.history.at(-1)).alternative}</p>}
      <ExhibitLedger exhibits={suggestions} navigate={navigate} empty={catalogueReady && exhibits.length ? 'Votre visite couvre toutes les expositions disponibles.' : 'Les prochaines expositions seront proposées lorsque les archives seront disponibles.'} />
    </section>
  </article>;
}
