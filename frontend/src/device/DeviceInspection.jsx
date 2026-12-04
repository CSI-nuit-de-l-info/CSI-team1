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
  const partClass = id => id === selected[0] ? 'cut-part is-selected' : 'cut-part';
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
          <path className="cut-waterline" d="M35 229h320m-320 22h320m-320 22h320" strokeDasharray="5 7"/>
          <ellipse className="cut-hull" cx="195" cy="223" rx="134" ry="34"/>
          <path className="cut-body" d="M115 186l80-38 80 38v44l-80 34-80-34Z"/>
          <path className="cut-edge" d="M115 186l80 37 80-37m-80 37v40"/>
          <g className={partClass('solar')}><path className="cut-fill" d="M141 114l54-29 72 24-63 34Z"/>
          <path d="M159 105l66 26m-49-34 65 26m-63 5 53-29"/></g>
          <path className={partClass('antenna')} d="M228 52v62m-14-51q14-17 28 0m-37-8q23-25 46 0" strokeWidth="2"/>
          <g className={partClass('battery')}><rect className="cut-fill" x="154" y="150" width="42" height="26" rx="3"/>
          <path className="cut-glyph" d="M173 154l-5 10h8l-5 8" strokeWidth="2"/></g>
          <rect className={partClass('radio') + ' cut-fill'} x="224" y="131" width="36" height="26" rx="4"/>
          <path className={partClass('sensor')} d="M195 264v16h15v-12" strokeWidth="4"/>
          {parts.map(([id,,, [x,y]], index) => <g key={id} className={partClass(id) + ' cut-marker'}><circle cx={x} cy={y} r="16"/><text x={x} y={y + 5} textAnchor="middle">{index + 1}</text></g>)}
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
      <div className="device-readout" aria-live="polite"><strong>{selected[1]}</strong><p>{selected[2]}</p><p key={status[selected[0]]} className="device-status instrument-tick">{status[selected[0]]}</p></div>
      <a href="#ocean-controls-title">Piloter le jumeau numérique</a>
    </div>
  </section>;
}
