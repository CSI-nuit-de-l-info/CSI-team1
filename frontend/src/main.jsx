import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readStorage, saveStorage } from '../museum.js';
import { museum } from './data/museum.js';
import { Expedition, Surf } from './Workshops.jsx';
import { Investigation } from './Investigation.jsx';
import { CoastLab } from './CoastLab.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';
import { useMission } from './mission/useMission.js';
import { stages } from './mission/missionState.js';
import { MissionNavigation, NamibMission, SurfMission } from './mission/Mission.jsx';
import { museumRooms, roomKeywords } from './museumRooms.js';
import { labels } from './museum/art.js';
import { MuseumLink, ExhibitLink } from './museum/Links.jsx';
import { MuseumMap, RoomIcon } from './museum/MuseumMap.jsx';
import { TimeWarp } from './museum/TimeWarp.jsx';
import { Chronicle, FutureLabs, JourneyRail, MuseumGalleries, scrollToSection, useReveal } from './museum/Journey.jsx';

// The 2018 and 2020 workshops are optional commemorative archives. Set to
// false to remove them from the journey without affecting anything else.
const SHOW_ARCHIVES = true;
const archiveAnchors = ['ateliers', 'namib', 'surf'];
import { ExhibitSources, ExhibitView, MuseumRoom, TimeJourney } from './museum/Exhibitions.jsx';
import { useMuseumNavigation } from './museum/useMuseumNavigation.js';
import '../styles.css';
import './museum/museum.css';
import './museum/cinematic.css';
import './passport/passport.css';
import { LegacyPassport } from './passport/LegacyPassport.jsx';
import { restorePassport } from './passport/summary.js';
import { EntranceDepth } from './museum/EntranceDepth.jsx';
import { useAccount } from './account/useAccount.js';
import { hasProgress } from './account/accountProgress.js';
import { AccountButton, AccountPage } from './account/AccountPage.jsx';
import { routeHref } from './museum/navigation.js';
import './account/account.css';
import './museum/timetravel.css';
import './museum/journey.css';
import './theme/refine.css';
import './theme/temporal.css';

const filters = [['all', 'Toutes les salles'], ['archive', 'Archives'], ['challenge', 'Défis'], ['fiction', 'Fictions']];
const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
const passportKey = 'horizon2046-passport';

const Catalogue = memo(function Catalogue({ exhibits, visited, navigate }) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);

  function clearSearch() {
    setQuery('');
    searchRef.current.focus();
  }
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  const visible = exhibits.filter(exhibit => {
    if (filter !== 'all' && filter !== exhibit.kind) return false;
    const searchable = normalize([exhibit.year, exhibit.topic, exhibit.title, exhibit.summary, exhibit.body, roomKeywords(exhibit.id)].join(' '));
    return words.every(word => searchable.includes(word));
  });
  return <section className="wrap section" id="collections">
    <header className="museum-heading"><p className="eyebrow">Index des expositions</p><h1>Catalogue</h1></header>
    <div className="collection-tools">
      <div className="filters" role="group" aria-label="Filtrer les collections">
        {filters.map(([id, name]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>)}
      </div>
      <div className="search"><label htmlFor="catalogue-search">Rechercher</label>
        <div className="search-field">
          <input ref={searchRef} id="catalogue-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Un thème, une date, un mot…" />
          {query && <button type="button" onClick={clearSearch} aria-label="Effacer la recherche">Effacer</button>}
        </div>
      </div>
    </div>
    <p className="catalogue-count muted" role="status">{visible.length} {visible.length === 1 ? 'fiche' : 'fiches'}</p>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] gap-4">{visible.map(exhibit => <article className="card flex flex-col" key={exhibit.id}>
      <div className="card-art" style={{ '--tone': exhibit.tone }}><span aria-hidden="true">{exhibit.year}</span>{visited.includes(exhibit.id) && <span className="visited">Visitée</span>}</div>
      <div className="card-content flex flex-1 flex-col items-start p-5"><p className="eyebrow">{exhibit.year} · {labels[exhibit.kind]} · {exhibit.topic}</p>
        <h3>{exhibit.title}</h3><p>{exhibit.summary}</p>
        <ExhibitLink className="catalogue-exhibit" exhibit={exhibit} back={{ page: 'catalogue' }} navigate={navigate}
          aria-label={'Entrer dans l’exposition : ' + exhibit.title}>Entrer dans l’exposition</ExhibitLink>
      </div>
    </article>)}</div>
    {!visible.length && <div className="empty-state">
      <p>Aucune fiche ne correspond à ces critères.</p>
      <button type="button" onClick={() => { setFilter('all'); clearSearch(); }}>Voir toutes les fiches</button>
    </div>}
  </section>;
});

function VisitDialog({ visit, exhibits, modalRef, onClose, onGo, onJump }) {
  const titleRef = useRef(null);
  const exhibit = visit && exhibits[visit.index];
  useEffect(() => {
    if (!visit) return;
    if (!modalRef.current.open) modalRef.current.showModal();
    titleRef.current.focus({ preventScroll: true });
  }, [visit, modalRef]);
  return <dialog ref={modalRef} aria-labelledby="exhibit-title" onClose={onClose}>
    {exhibit && <>
      <form className="close" method="dialog"><button>Fermer</button></form>
      <div className="scene" key={exhibit.id}>
        <p className="eyebrow">{exhibit.year} · {labels[exhibit.kind]}</p>
        <h2 id="exhibit-title" tabIndex="-1" ref={titleRef}>{exhibit.title}</h2>
        <p id="exhibit-body">{exhibit.body}</p>
        <ExhibitSources sources={exhibit.sources} />
        {exhibit.impact && <section id="exhibit-context"><h3>Ce que cette réussite a changé</h3><p>{exhibit.impact}</p></section>}
        {exhibit.link && <a id="exhibit-link" href={exhibit.link[1]} onClick={event => {
          if (exhibit.link[1].startsWith('#')) { event.preventDefault(); onJump(exhibit.link[1]); }
        }}>{exhibit.link[0]}</a>}
      </div>
      {visit.guided && <div id="tour-actions">
        <button type="button" disabled={visit.index === 0} onClick={() => onGo(visit.index - 1)}>Précédent</button>
        <span aria-live="polite">{visit.index + 1} / {exhibits.length}</span>
        <button type="button" className="primary" onClick={() => visit.index === exhibits.length - 1 ? modalRef.current.close() : onGo(visit.index + 1)}>
          {visit.index === exhibits.length - 1 ? 'Terminer' : 'Suivant'}
        </button>
      </div>}
    </>}
  </dialog>;
}

function App() {
  const mission = useMission();
  const exhibitsRef = useRef([]);
  const yearOf = useCallback(route => (route.page === 'exhibit' || (route.page === 'timeline' && route.id))
    ? exhibitsRef.current.find(exhibit => exhibit.id === route.id)?.year ?? null : null, []);
  const { route, navigate, lastVisit, journey } = useMuseumNavigation(yearOf);
  const atHome = route.page === 'home';
  const guidedCase = mission.active && mission.state.device;
  const selectObservation = evidence => mission.dispatch({ type: 'observe', evidence });
  const [catalogue, setCatalogue] = useState({ status: 'loading', items: [], source: null });
  const exhibits = catalogue.items;
  exhibitsRef.current = exhibits;
  const [attempt, setAttempt] = useState(0);
  const [visit, setVisit] = useState(null);
  const [passport, setPassport] = useState(() => restorePassport(readStorage(passportKey, {})));
  const accountPages = ['connexion', 'inscription', 'compte'];
  const returnTo = useRef('/');
  useEffect(() => { if (!accountPages.includes(route.page)) returnTo.current = routeHref(route); }, [route]);
  const progress = useMemo(() => ({ passport, mission: mission.state }), [passport, mission.state]);
  const account = useAccount(progress, value => {
    setPassport(restorePassport(value.passport ?? {}));
    mission.dispatch({ type: 'restore', value: value.mission });
  });
  const visitor = account.status === 'member' ? account.user.displayName : null;
  const [openRoom, setOpenRoom] = useState(null);
  const [archivesOpen, setArchivesOpen] = useState(false);
  const recordVisit = useCallback(id => setPassport(previous => previous.visited.includes(id) ? previous : { ...previous, visited: [...previous.visited, id] }), []);
  function enterRoom(id) {
    setOpenRoom(id);
    requestAnimationFrame(() => scrollToSection(id ? 'gallery-room-panel' : 'salles'));
  }
  function openArchive(id) {
    setArchivesOpen(true);
    requestAnimationFrame(() => scrollToSection(id));
  }
  const modalRef = useRef(null);
  const opener = useRef(null);
  const destination = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    museum.catalogue({ signal: controller.signal }).then(({ data, source }) => {
      if (!controller.signal.aborted) setCatalogue({ status: 'ready', items: data, source });
    }).catch(() => {
      if (controller.signal.aborted) return;
      setCatalogue(previous => ({ ...previous, status: 'error' }));
    });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => { saveStorage(passportKey, passport); }, [passport]);

  useEffect(() => {
    if (route.page !== 'exhibit' || !exhibits.some(exhibit => exhibit.id === route.id)) return;
    setPassport(previous => previous.visited.includes(route.id) ? previous : { ...previous, visited: [...previous.visited, route.id] });
  }, [exhibits, route.id, route.page]);

  function go(index, guided, items = exhibits) {
    const id = items[index].id;
    setPassport(previous => previous.visited.includes(id) ? previous : { ...previous, visited: [...previous.visited, id] });
    setVisit({ index, guided, items });
  }
  function close() {
    setVisit(null);
    if (destination.current) {
      const hash = destination.current;
      destination.current = null;
      navigate('/' + hash);
    } else {
      opener.current?.focus({ preventScroll: true });
    }
  }
  function retryCatalogue() {
    if (account.status === 'unavailable') account.retry();
    setCatalogue(previous => ({ ...previous, status: 'loading' }));
    setAttempt(previous => previous + 1);
  }

  useReveal(exhibits.length + ':' + openRoom + ':' + route.page);
  const visitedCount = exhibits.filter(exhibit => passport.visited.includes(exhibit.id)).length;
  const missionLabel = mission.progress.completed.length === stages.length ? 'Revoir la mission' :
    mission.progress.completed.length ? 'Reprendre la mission' : 'Commencer la mission';
  const passportView = <section className="passport wrap" aria-labelledby="passport-title">
    <div><p className="eyebrow">{visitor ? 'Le parcours de ' + visitor : 'Votre parcours'}</p><h2 id="passport-title">Passeport de visite</h2>
      {account.status === 'guest' && <p className="passport-account">Visite enregistrée sur cet appareil. <MuseumLink route={{ page: 'inscription' }} navigate={navigate}>Créer un compte</MuseumLink> pour la retrouver partout.</p>}
      {visitor && <p className="passport-account">Synchronisé avec votre compte.</p>}</div>
    <div><label htmlFor="passport-progress">{visitedCount} / {exhibits.length} expositions visitées</label>
      <progress id="passport-progress" value={visitedCount} max={exhibits.length || 1} /></div>
    <MuseumLink route={{ page: 'passport' }} navigate={navigate}>Ouvrir mon passeport</MuseumLink>
    <div className="passport-mission">
      <p><strong>{mission.progress.completed.length} / {stages.length}</strong> activités de mission accomplies</p>
      <p><strong>{mission.progress.decisions.length}</strong> décision(s) enregistrée(s)</p>
    </div>
  </section>;
  const archiveStatus = <section className="wrap section" id="chronologie" tabIndex="-1">
    <span id="collections"></span>
    {catalogue.status === 'ready' ? <>
      <h2>Collections</h2><p role="status">Aucune archive à afficher pour le moment.</p>
      <button type="button" onClick={retryCatalogue}>Actualiser les archives</button>
    </> : <>
      <p role="status">{catalogue.status === 'error'
        ? 'Les archives et la démonstration ne sont pas disponibles.' : 'Chargement des archives…'}</p>
      {catalogue.status === 'error' && <button type="button" onClick={retryCatalogue}>Réessayer</button>}
    </>}
  </section>;

  return <>
    <a className="skip" href="#main" onClick={event => {
      event.preventDefault();
      document.getElementById('main')?.focus();
    }}>Aller au contenu</a>
    <header className="bar museum-bar">
      <MuseumLink className="brand" route={{ page: 'home' }} navigate={navigate}><span aria-hidden="true">✳</span> HORIZON <strong>2046</strong></MuseumLink>
      <nav aria-label="Navigation principale">{[
        ['timeline', 'Traversée'], ['map', 'Plan du musée'], ['catalogue', 'Catalogue'], ['passport', 'Passeport'],
      ].map(([page, name]) => <MuseumLink key={page} route={{ page }} navigate={navigate} aria-current={route.page === page ? 'page' : undefined}
        data-progress={page === 'passport' && exhibits.length ? visitedCount + '/' + exhibits.length : undefined}
        aria-description={page === 'passport' && exhibits.length ? visitedCount + ' expositions visitées sur ' + exhibits.length : undefined}>{name}</MuseumLink>)}</nav>
      <div className="header-actions flex flex-wrap gap-2"><ThemeToggle /><AccountButton account={account} navigate={navigate} active={accountPages.includes(route.page)} /><button type="button" disabled={!exhibits.length}
        onClick={event => { opener.current = event.currentTarget; go(0, true); }}>Visite guidée</button></div>
    </header>
    <main id="main" tabIndex="-1">
      {catalogue.source === 'offline' && <aside className="wrap museum-notice">
        <p role="status"><strong>Démonstration hors ligne.</strong> Les archives affichées proviennent du musée embarqué.</p>
        <button type="button" onClick={retryCatalogue} disabled={catalogue.status === 'loading'}>
          {catalogue.status === 'loading' ? 'Connexion en cours…' : 'Réessayer la connexion'}
        </button>
        {catalogue.status === 'error' && <p role="status">Les archives en ligne restent indisponibles.</p>}
      </aside>}
      <div id="museum-view" tabIndex="-1">
        {route.page === 'map' && <MuseumMap roomId={route.id} navigate={navigate} exhibits={exhibits} visited={passport.visited} />}
        {route.page === 'room' && <MuseumRoom route={route} navigate={navigate} exhibits={exhibits} visited={passport.visited} />}
        {route.page === 'timeline' && (exhibits.length ? <TimeJourney route={route} navigate={navigate} exhibits={exhibits} /> : archiveStatus)}
        {exhibits.length > 0 && <div hidden={route.page !== 'catalogue'}><Catalogue exhibits={exhibits} visited={passport.visited} navigate={navigate} /></div>}
        {route.page === 'catalogue' && !exhibits.length && archiveStatus}
        {route.page === 'exhibit' && (catalogue.status === 'ready' || exhibits.length ? <ExhibitView route={route} navigate={navigate} exhibits={exhibits} /> : archiveStatus)}
        {accountPages.includes(route.page) && <AccountPage account={account} page={route.page} navigate={navigate}
          hasJourney={account.guestJourney && hasProgress(progress)} onDone={() => navigate(returnTo.current)} />}
        {route.page === 'passport' && <LegacyPassport visitor={visitor} exhibits={exhibits} passport={passport} mission={mission.state} catalogueReady={catalogue.status === 'ready'} navigate={navigate} onMission={() => {
          navigate('/#' + mission.state.stage);
          mission.visit(mission.state.stage);
        }} onStandalone={() => {
          mission.exit('enquete');
          navigate('/#enquete');
        }} />}
        <div hidden={!atHome}>
          <section className="hero museum-entrance" id="entree" aria-labelledby="hero-title">
            <EntranceDepth navigate={navigate} exhibits={atHome ? exhibits : []} />
            <div className="wrap"><p className="eyebrow">Horizon 2046 · Musée des réussites humaines</p>
              {visitor && <p className="hero-welcome">Bon retour, <strong>{visitor}</strong>. {mission.progress.completed.length || passport.visited.length
                ? 'Votre visite reprend là où vous l’aviez laissée.' : 'Votre carnet de visiteur est prêt.'}</p>}
              <h1 id="hero-title" tabIndex="-1">De retour<br />du <em>futur.</em></h1>
              <p className="lede">Vos souvenirs de 2046 s’effacent. Retraversez quarante ans de réussites humaines, expérimentez les inventions du futur et décidez de ce que l’atlas publiera.</p>
              <div className="hero-actions flex flex-wrap items-center gap-2.5 min-[381px]:gap-3.5">
                <button type="button" className="primary" onClick={() => mission.visit(mission.state.stage)}>{missionLabel}</button>
                <a href="#traversee" className="outline-link" onClick={event => { event.preventDefault(); scrollToSection('traversee'); }}>Explorer librement</a>
                <MuseumLink route={{ page: 'timeline' }} navigate={navigate} className="outline-link portal-equivalent">Traverser le temps</MuseumLink>
              </div>
              <nav className="hero-rooms" aria-label="Accès direct aux salles">
                <p className="hero-rooms-label">Entrer directement dans une salle</p>
                {museumRooms.map(room => <a key={room.id} href={'#salles'} style={{ '--room-accent': room.accent }}
                  onClick={event => { event.preventDefault(); enterRoom(room.id); }}>
                  <RoomIcon name={room.icon} /><span>{room.title}</span>
                </a>)}
              </nav>
            </div>
            <p className="image-credit"><a href="https://esawebb.org/images/weic2205a/">Nébuleuse de la Carène</a> · NASA, ESA, CSA, and STScI</p>
          </section>
          {lastVisit && <div className="wrap museum-entry-links">
            <MuseumLink href={lastVisit} navigate={navigate}>Reprendre ma visite</MuseumLink>
          </div>}
          {atHome && !exhibits.length && archiveStatus}
          {exhibits.length > 0 && <>
            <Chronicle exhibits={exhibits} visited={passport.visited} onVisit={recordVisit} navigate={navigate} onOpenArchive={openArchive} archives={SHOW_ARCHIVES} />
            <MuseumGalleries exhibits={exhibits} visited={passport.visited} selected={openRoom} onSelect={enterRoom} onVisit={recordVisit} navigate={navigate} archives={SHOW_ARCHIVES} />
            <FutureLabs exhibits={exhibits} visited={passport.visited} onVisit={recordVisit} navigate={navigate} />
          </>}
      {mission.active && <MissionNavigation mission={mission} />}
      {SHOW_ARCHIVES && <section className="workshops archives" id="ateliers" tabIndex="-1" aria-labelledby="archives-title"><div className="wrap section">
        <div className="archives-head">
          <div><p className="eyebrow">Facultatif · 20 ans de Nuit de l’Info</p><h2 id="archives-title">Archives interactives</h2>
            <p>Deux sujets d’éditions passées, réinterprétés comme ateliers pédagogiques. <strong>2018 · Seul dans le Namib</strong> : décider avec des informations datées, loin de tout réseau. <strong>2020 · Surfrider</strong> : suivre l’exposition des surfeurs aux eaux littorales et faire remonter des observations utiles. Ce ne sont ni des soumissions officielles ni l’origine réelle des inventions du futur.</p></div>
          {!(mission.active || archiveAnchors.includes(route.anchor)) && <button type="button" aria-expanded={archivesOpen} aria-controls="archives-content"
            onClick={() => setArchivesOpen(open => !open)}>{archivesOpen ? 'Refermer les archives' : 'Ouvrir les ateliers 2018 et 2020'}</button>}
        </div>
        <div id="archives-content" hidden={!(archivesOpen || mission.active || archiveAnchors.includes(route.anchor))} className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,25rem),1fr))] items-start gap-4"><Expedition>{mission.active && <NamibMission decision={mission.state.namibDecision}
            hasCase={Boolean(mission.state.checkpoint)} onDecide={choice => mission.dispatch({ type: 'decide', choice })} onContinue={() => mission.visit('surf')} />}</Expedition>
          <Surf onSelectObservation={mission.active && mission.state.namibDecision ? selectObservation : undefined}
            selectedObservation={mission.state.observation}>
            {mission.active && mission.state.namibDecision && <SurfMission selected={mission.state.observation} hasCase={Boolean(mission.state.checkpoint)}
              onSelect={selectObservation} onContinue={() => mission.visit('oceanguard')} />}
          </Surf></div>
      </div></section>}
      <CoastLab mission={mission.active && mission.state.observation ? {
        selected: mission.state.device,
        onSelect: (evidence, config) => mission.dispatch({ type: 'record-device', evidence, config }),
        onContinue: () => mission.visit('enquete'),
      } : undefined} />
      <Investigation key={guidedCase ? mission.state.namibDecision + ':' + mission.state.observation.id + ':' + JSON.stringify(guidedCase) : 'free'}
        mission={guidedCase ? {
          observation: mission.state.observation, device: guidedCase, namibDecision: mission.state.namibDecision, checkpoint: mission.state.checkpoint,
          onCheckpoint: checkpoint => mission.dispatch({ type: 'save-case', checkpoint }),
          onRestart: () => mission.dispatch({ type: 'restart-case' }),
        } : undefined}
        onComplete={standalone => setPassport(previous => ({ ...previous, standalone }))} />
          <section className="journey-chapter heritage" id="heritage" tabIndex="-1" aria-label="L’Héritage 2046">
            <div className="wrap chapter-heading" data-reveal>
              <p className="eyebrow">Épilogue · L’Héritage 2046</p>
              <h2>Nous sommes en 2026. Et si ce futur commençait avec vous ?</h2>
            </div>
            {atHome && passportView}
          </section>
        </div>
      </div>
    </main>
    <footer className="wrap bar footer"><span>Horizon 2046</span><span>La Nuit de l’Info · 20e édition</span></footer>
    <TimeWarp journey={journey} />
    <JourneyRail active={atHome && exhibits.length > 0} />
    <VisitDialog visit={visit} exhibits={visit?.items ?? exhibits} modalRef={modalRef} onClose={close}
      onGo={index => go(index, true, visit.items)} onJump={hash => { destination.current = hash; modalRef.current.close(); }} />
  </>;
}

createRoot(document.getElementById('root')).render(<App />);

