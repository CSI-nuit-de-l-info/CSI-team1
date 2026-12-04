import React, { useEffect, useReducer, useRef, useState } from 'react';
import { DeviceTwin } from './device/DeviceTwin.jsx';
import { deviceReducer, initialDevice } from './device/deviceSimulation.js';
import './coastlab.css';

function inspectDevice() {
  const dashboard = document.getElementById('oceanguard');
  dashboard.focus({ preventScroll: true });
  dashboard.scrollIntoView({ block: 'start' });
}

const actions = {
  dunes: { label: 'Restaurer les dunes', detail: 'Les plantes retiennent le sable et la dune laisse plus de place au recul du rivage.' },
  buoys: { label: 'Poser des balises', detail: 'Les balises aident à cibler des prélèvements après une pluie.' },
  solar: { label: 'Outiller le port', detail: 'Des panneaux alimentent les équipements du port et les relais des balises.' },
};
const plans = {
  baseline: { dunes: false, buoys: false, solar: false },
  habitat: { dunes: true, buoys: false, solar: false },
  observed: { dunes: true, buoys: true, solar: true },
};
const names = { baseline: 'Rivage actuel', habitat: 'Dunes restaurées', observed: 'Rivage équipé' };

function Map({ settings }) {
  return <div className={settings.weather === 'storm' ? 'coast-map storm' : 'coast-map'} role="img"
    aria-label={'Vue de dessus : port, plage et océan. ' + Object.entries(actions).map(([id, action]) => action.label + ' : ' + (settings[id] ? 'actif.' : 'inactif.')).join(' ')}>
    <svg viewBox="0 0 560 260" aria-hidden="true" className="coast-contours"><path className="coast-contour-land" d="M0 70Q120 20 176 100T305 130V260H0Z" /><path className="coast-contour-shore" d="M304 0Q240 50 305 130T305 260" fill="none" strokeWidth="14"/><path className="coast-contour-pier" d="M334 110h114v17H334z"/><path className="coast-contour-current" d="M365 45h176m-159 35h129m-144 89h190m-192 32h112" strokeDasharray="10 8"/></svg><span className="coast-map-port">Port</span><span className="coast-map-ocean">Océan</span>
    {settings.dunes && <span className="coast-map-dunes">Dunes</span>}
    {settings.buoys && <span className="coast-map-buoys">Balises</span>}
    {settings.solar && <span className="coast-map-solar">Solaire</span>}
  </div>;
}

export function CoastLab({ mission }) {
  const [settings, setSettings] = useState(plans.baseline);
  const [device, dispatchDevice] = useReducer(deviceReducer, null, initialDevice);
  const [part, setPart] = useState('antenna');
  const { weather, connected } = device;
  const lowBattery = device.battery <= 150;
  const [stage, setStage] = useState('waiting');
  const [mode, setMode] = useState('3d');
  const host = useRef(null);
  const model = useRef(null);

  useEffect(() => {
    if (mode !== '3d') return;
    let active = true;
    let observer;
    let instance;
    function fallback() {
      if (active) setStage('fallback');
    }
    async function mount() {
      try {
        const { makeCoast } = await import('./coastScene.js');
        if (!active) return;
        instance = makeCoast(host.current, fallback, inspectDevice);
        model.current = instance;
        setStage('ready');
      } catch {
        fallback();
      }
    }
    const surface = host.current;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect();
          mount();
        }
      }, { rootMargin: '180px' });
      observer.observe(surface);
    } else {
      mount();
    }
    return () => {
      active = false;
      observer?.disconnect();
      instance?.dispose();
      model.current = null;
    };
  }, [mode]);

  useEffect(() => {
    if (stage === 'ready') model.current?.update({ ...settings, weather, connected, lowBattery, part });
  }, [settings, stage, weather, connected, lowBattery, part]);

  const preset = Object.keys(plans).find(key => Object.keys(actions).every(id => plans[key][id] === settings[id]));
  const is3d = mode === '3d' && stage === 'ready';
  const showMap = mode === 'map' || stage === 'fallback';
  function changeMode() {
    setStage('waiting');
    setMode(mode === '3d' ? 'map' : '3d');
  }
  const summary = weather === 'storm'
    ? settings.buoys ? 'Après l’averse, les balises donnent des repères pour organiser un contrôle.' : 'Après l’averse, OceanGuard offre un point de suivi. Sans les autres balises, le port dispose de moins de points de comparaison.'
    : settings.dunes ? 'Les dunes forment une zone tampon entre la plage et le port.' : 'Entre le port et la plage, le rivage a peu de place pour reculer.';
  return <section className="coast-section section" id="maquette" aria-labelledby="coast-title">
    <div className="wrap">
      <p className="eyebrow">Atelier 3D · Fiction prospective · 2046</p>
      <h2 id="coast-title">Dessinez le rivage</h2>
      <p className="muted max-w-[58ch]">Composez un littoral, explorez la maquette et déclenchez une averse pour voir comment votre aménagement réagit.</p>
      <div className="coast-layout grid gap-4 min-[850px]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="coast-display">
          <div className="coast-viewport-head">
            <span className="status-tag" data-kind="simulation">Simulation</span>
            <span className="coast-viewport-mode">{showMap ? 'Vue de dessus' : 'Maquette 3D'}</span>
          </div>
          <figure className="m-0">
            <div className="coast-stage">
              {mode === '3d' && <div className="coast-canvas" ref={host} hidden={showMap} />}
              {showMap && <>
                <Map settings={{ ...settings, weather }} />
                <button type="button" className="ocean-map-marker" onClick={inspectDevice}>OceanGuard</button>
              </>}
              {mode === '3d' && stage === 'waiting' && <p className="coast-loading" role="status">Préparation de la maquette…</p>}
              <span className="coast-caption instrument-tick" aria-hidden="true" key={weather + (preset ?? 'custom')} data-weather={weather}>{weather === 'storm' ? 'Après une forte pluie' : 'Temps calme'} · {preset ? names[preset] : 'Aménagement personnalisé'}</span>
            </div>
            <figcaption className="sr">Maquette fictive : {weather === 'storm' ? 'forte pluie' : 'temps calme'}. La bouée OceanGuard peut être inspectée avec le bouton ci-dessous.</figcaption>
          </figure>
          <div className="coast-camera flex flex-wrap items-center gap-2" role="group" aria-label="Vue du rivage">
            {is3d && <>
              <button type="button" onClick={() => model.current.rotate(1)} aria-label="Tourner la vue à gauche">Gauche</button>
              <button type="button" onClick={() => model.current.rotate(-1)} aria-label="Tourner la vue à droite">Droite</button>
              <button type="button" onClick={() => model.current.focusDevice()}>Gros plan sur la bouée</button>
              <button type="button" onClick={() => model.current.reset()}>Vue initiale</button>
            </>}
            <button type="button" onClick={inspectDevice}>Inspecter OceanGuard</button>
            {stage !== 'fallback' && <button type="button" onClick={changeMode}>{mode === '3d' ? 'Vue de dessus' : 'Revenir en 3D'}</button>}
          </div>
          {is3d && <p className="coast-tip">Faites glisser la maquette ou utilisez les boutons pour la faire pivoter.</p>}
          {stage === 'fallback' && <p className="coast-tip" role="status">La 3D est indisponible sur cet appareil. La vue de dessus reste interactive.</p>}
        </div>
        <div className="panel coast-controls">
          <fieldset>
            <legend>Point de départ</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(names).map(([id, label]) => <button key={id} type="button" aria-pressed={preset === id}
                onClick={() => setSettings(previous => ({ ...previous, ...plans[id] }))}>{label}</button>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>Aménagements</legend>
            {Object.entries(actions).map(([id, action]) => <label key={id} className="coast-option">
              <input type="checkbox" checked={settings[id]} onChange={event => {
                const enabled = event.target.checked;
                setSettings(previous => ({ ...previous, [id]: enabled }));
              }} />
              <span><strong>{action.label}</strong><small>{action.detail}</small></span>
            </label>)}
          </fieldset>
          <fieldset>
            <legend>Météo</legend>
            <div className="flex flex-wrap gap-2">
              {[['calm', 'Temps calme'], ['storm', 'Forte pluie']].map(([id, label]) => <button key={id} type="button"
                aria-pressed={weather === id} onClick={() => dispatchDevice({ type: 'weather', value: id })}>{label}</button>)}
            </div>
          </fieldset>
          <p className="coast-summary" role="status" data-weather={weather}><span key={summary} className="instrument-tick">{summary}</span></p>
          <a href="#enquete">Poursuivre avec l’enquête sur l’eau</a>
        </div>
      </div>
      <DeviceTwin state={device} dispatch={dispatchDevice} mission={mission} part={part} onPart={setPart} />
    </div>
  </section>;
}
