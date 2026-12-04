import React from 'react';
import { modes } from './deviceSimulation.js';

const parts = [
  ['antenna', 'Antenne', 'Relie la bouée au port. Une coupure bloque les prochaines réceptions.', [228, 48]],
  ['solar', 'Panneau solaire', 'Alimente la batterie par temps calme dans ce scénario.', [146, 104]],
  ['battery', 'Batterie', 'Stocke l’énergie utilisée par le capteur et les transmissions.', [169, 163]],
  ['sensor', 'Capteur optique', 'Mesure les particules en suspension. Il ne détermine pas si l’eau est sûre.', [201, 261]],
  ['radio', 'Transmission', 'Envoie le dernier échantillon inédit quand la liaison est active.', [241, 144]],
];

export function DeviceInspection({ state, part, onPart }) {
  const selected = parts.find(item => item[0] === part) ?? parts[0];
  const status = {
    antenna: state.connected ? 'Liaison active' : 'Liaison coupée',
    solar: state.weather === 'calm' ? 'Apport simulé : 2 unités par minute' : 'Averse : aucun apport solaire dans ce scénario',
    battery: (state.battery / 10).toLocaleString('fr') + ' % de charge',
    sensor: 'Prélèvement toutes les ' + modes[state.mode].sampleEvery + ' minutes simulées',
    radio: 'Envoi prévu toutes les ' + state.reportEvery + ' minutes · ' + state.history.length + ' lectures reçues',
  };
  return <section className="device-inspection" aria-labelledby="inspect-title">
    <figure className="device-cutaway">
      <div className="device-plate">
        <svg viewBox="0 0 390 320" aria-hidden="true" fill="none">
          <path d="M35 229h320m-320 22h320m-320 22h320" stroke="#719aab" strokeDasharray="5 7"/>
          <ellipse cx="195" cy="223" rx="134" ry="34" fill="#214552" stroke="#7ec0c0"/>
          <path d="M115 186l80-38 80 38v44l-80 34-80-34Z" fill="#365760" stroke="#9bc7bd"/>
          <path d="M115 186l80 37 80-37m-80 37v40" stroke="#cfeeb5"/>
          <path d="M141 114l54-29 72 24-63 34Z" fill="#335a78" stroke="#92d6e8"/>
          <path d="M159 105l66 26m-49-34 65 26m-63 5 53-29" stroke="#92d6e8"/>
          <path d="M228 52v62m-14-51q14-17 28 0m-37-8q23-25 46 0" stroke="#78b9ff" strokeWidth="2"/>
          <rect x="154" y="150" width="42" height="26" rx="3" fill="#d4ea94"/>
          <path d="M173 154l-5 10h8l-5 8" stroke="#294941" strokeWidth="2"/>
          <rect x="224" y="131" width="36" height="26" rx="4" fill="#71b3c6"/>
          <path d="M195 264v16h15v-12" stroke="#fbdd91" strokeWidth="4"/>
          {parts.map(([id,,, [x,y]], index) => <g key={id}><circle cx={x} cy={y} r="16" fill={id === selected[0] ? '#78b9ff' : '#182833'} stroke="#78b9ff"/><text x={x} y={y + 5} textAnchor="middle" fill={id === selected[0] ? '#192621' : '#78b9ff'}>{index + 1}</text></g>)}
        </svg>
        {parts.map(([id,label,, [x,y]], index) => <button key={id} type="button" className="device-hotspot"
          style={{ left: x / 390 * 100 + '%', top: y / 320 * 100 + '%' }}
          aria-label={label} aria-pressed={id === selected[0]} onClick={() => onPart(id)}>{index + 1}</button>)}
      </div>
      <figcaption>Coupe de principe · invention fictive</figcaption>
    </figure>
    <div><p className="eyebrow">Salle des inventions · OG-2046-01</p><h4 id="inspect-title">Anatomie de la bouée</h4>
      <div className="device-parts" role="group" aria-label="Composants de la bouée">{parts.map(([id,label], index) =>
        <button className="component-option" key={id} type="button" aria-pressed={id === selected[0]} onClick={() => onPart(id)}>{index + 1} · {label}</button>)}</div>
      <div className="device-readout" aria-live="polite"><strong>{selected[1]}</strong><p>{selected[2]}</p><p>{status[selected[0]]}</p></div>
      <a href="#ocean-controls-title">Piloter le jumeau numérique</a>
    </div>
  </section>;
}
