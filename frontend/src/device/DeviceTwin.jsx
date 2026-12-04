import React, { useEffect, useState } from 'react';
import { DeviceInspection } from './DeviceInspection.jsx';
import { deviceEvidence } from './deviceEvidence.js';
import { deviceId, deviceStatus, intervals, modes, timestamp } from './deviceSimulation.js';

export function clockLabel(minute) {
  return timestamp(minute).slice(11, 16) + ' UTC';
}

function ReadingHistory({ history }) {
  const first = history[0].received;
  const span = Math.max(1, history.at(-1).received - first);
  const points = history.map(item => [42 + (item.received - first) / span * 282, 123 - item.turbidity * 3.1]);
  return <section className="ocean-history" aria-labelledby="ocean-history-title">
    <h4 id="ocean-history-title">Turbidité reçue au fil du temps</h4>
    <p className="muted">Axe horizontal : heure de réception. Axe vertical : turbidité simulée en NTU.</p>
    <svg viewBox="0 0 342 154" role="img" aria-label="Graphique des mesures simulées reçues. Les valeurs sont détaillées dans le tableau.">
      {[0, 10, 20, 30].map(value => <g key={value} transform={'translate(0 ' + (123 - value * 3.1) + ')'}>
        <text x="13" y="4" fill="currentColor" fontSize="10">{value}</text>
        <path d="M 37 0 H 324" stroke="currentColor" opacity=".25" />
      </g>)}
      <polyline points={points.map(pair => pair.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" />
      {points.map(([x, y], index) => <circle key={history[index].received} cx={x} cy={y} r="3" fill="var(--accent)" />)}
      <text x="39" y="145" fill="currentColor" fontSize="10">{clockLabel(first)}</text>
      {span > 1 && <text x="324" y="145" textAnchor="end" fill="currentColor" fontSize="10">{clockLabel(history.at(-1).received)}</text>}
    </svg>
    <details>
      <summary>Afficher le tableau des {history.length} lectures</summary>
      <div className="ocean-table-scroll"><table>
        <caption>Historique des lectures simulées, de la plus récente à la plus ancienne</caption>
        <thead><tr><th scope="col">Prélevée</th><th scope="col">Reçue</th><th scope="col">NTU</th></tr></thead>
        <tbody>{[...history].reverse().map(item => <tr key={item.received}>
          <td>{clockLabel(item.taken)}</td><td>{clockLabel(item.received)}</td><td>{item.turbidity}</td>
        </tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}

export function DeviceTwin({ state, dispatch, mission, part, onPart }) {
  const [playing, setPlaying] = useState(false);
  const status = deviceStatus(state);
  const evidence = deviceEvidence(state);
  const mode = modes[state.mode];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 850);
    return () => window.clearInterval(timer);
  }, [dispatch, playing]);

  function recordEvidence() {
    setPlaying(false);
    mission.onSelect(evidence, { mode: state.mode, reportEvery: state.reportEvery, weather: state.weather, connected: state.connected });
  }

  return <article className="panel ocean-twin" id="oceanguard" tabIndex="-1" aria-labelledby="ocean-title">
    <p className="eyebrow">2046 · Innovation fictive · Données simulées</p>
    <h3 id="ocean-title">OceanGuard 2046</h3>
    <a href="#maquette">Voir la bouée dans la maquette</a>
    <p>Une bouée à panneau solaire, batterie, capteur optique et liaison radio. Elle mesure la turbidité, une indication de la quantité de particules en suspension. Un relevé peut orienter un prélèvement, mais ne suffit pas à déterminer si l’eau est sûre.</p>
    <DeviceInspection state={state} part={part} onPart={onPart} />
    <div className="ocean-grid">
      <section aria-labelledby="ocean-controls-title">
        <h4 id="ocean-controls-title">Piloter {deviceId}</h4>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="primary" onClick={() => setPlaying(value => !value)}>{playing ? 'Mettre en pause' : 'Lire la simulation'}</button>
          <button type="button" onClick={() => { setPlaying(false); dispatch({ type: 'tick' }); }}>Avancer de 1 min</button>
          <button type="button" onClick={() => { setPlaying(false); dispatch({ type: 'reset' }); }}>Réinitialiser la bouée</button>
        </div>
        <label htmlFor="ocean-mode">Mode de fonctionnement</label>
        <select id="ocean-mode" value={state.mode} onChange={event => dispatch({ type: 'mode', value: event.target.value })}>
          {Object.entries(modes).map(([id, settings]) => <option key={id} value={id}>{settings.label}</option>)}
        </select>
        <label htmlFor="ocean-interval">Intervalle de transmission</label>
        <select id="ocean-interval" value={state.reportEvery} onChange={event => dispatch({ type: 'interval', value: Number(event.target.value) })}>
          {intervals.map(interval => <option key={interval} value={interval}>Toutes les {interval} minutes simulées</option>)}
        </select>
        <p className="muted">Le capteur prélève toutes les {mode.sampleEvery} min dans ce mode. Transmettre souvent rend le relevé plus frais et coûte plus d’énergie. Sous l’averse, le panneau ne recharge pas la batterie.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={state.weather === 'storm'}
            onClick={() => dispatch({ type: 'weather', value: state.weather === 'storm' ? 'calm' : 'storm' })}>Forte pluie</button>
          <button type="button" onClick={() => dispatch({ type: 'connection', value: !state.connected })}>
            {state.connected ? 'Couper la liaison' : 'Rétablir la liaison'}
          </button>
        </div>
      </section>
      <div className="ocean-readouts">
        <dl className="ocean-metrics">
          <div><dt>Horloge simulée</dt><dd key={state.minute} className="instrument-tick"><time dateTime={timestamp(state.minute)}>{clockLabel(state.minute)}</time></dd></div>
          <div><dt>Batterie</dt><dd key={state.battery} className="instrument-tick">{(state.battery / 10).toLocaleString('fr')} %</dd></div>
          <div data-off={!state.connected}><dt>Liaison radio</dt><dd key={String(state.connected)} className="instrument-tick">{state.connected ? 'Active' : 'Coupée'}</dd></div>
          <div><dt>Mode</dt><dd key={state.mode} className="instrument-tick">{mode.label}</dd></div>
        </dl>
        <section className="ocean-latest" aria-labelledby="ocean-read-title" data-recent={status.recent}>
          <h4 id="ocean-read-title">Dernière lecture reçue</h4>
          <strong key={status.reading.received} className="ocean-ntu instrument-tick">{status.reading.turbidity} NTU</strong> · {status.recent ? 'Récente pour le scénario actuel' : 'À ne pas utiliser comme lecture actuelle'}
          <p>Prélevée à {clockLabel(status.reading.taken)} · reçue à {clockLabel(status.reading.received)} · âge {status.age} min</p>
          <p className="muted">Fenêtre du scénario : {status.freshFor} min · conditions au prélèvement : {status.reading.weather === 'storm' ? 'averse' : 'temps calme'}.</p>
          <div className="ocean-alerts" role="status">
            {status.alerts.length ? <ul>{status.alerts.map(alert => <li key={alert}>{alert}</li>)}</ul> : <p>Aucune alerte.</p>}
          </div>
        </section>
        <ReadingHistory history={state.history} />
      </div>
    </div>
    {mission && <section className="mission-activity">
      <p className="eyebrow">Mission · Interpréter les mesures</p>
      <p>Ajoutez un relevé récent ou documentez ce qui manque. La pièce conserve l’état de la bouée au moment de votre sélection.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={recordEvidence}>{status.recent ? 'Ajouter la mesure récente' : 'Ajouter la lacune de transmission'}</button>
        {mission.selected && <button type="button" className="primary" onClick={() => { setPlaying(false); mission.onContinue(); }}>Continuer vers l’enquête</button>}
      </div>
      {mission.selected && <p role="status">Instantané enregistré (indépendant de la simulation en cours) · {mission.selected.evidence.type === 'measurement' ? 'mesure simulée' : 'lacune simulée'} · {mission.selected.evidence.scenario} · {modes[mission.selected.config.mode].label}, transmission toutes les {mission.selected.config.reportEvery} min.</p>}
      <a className="mission-index-link" href="#mission-navigation">Étapes de la mission</a>
    </section>}
  </article>;
}
