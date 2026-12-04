import React, { useState } from 'react';
import carinaDetail from '../../assets/carina.jpg';
import { art } from './art.js';
import { Credit } from './Artwork.jsx';
import './webb.css';

const points = [
  { id: 'ridge', position: [19.3, 29.5], title: 'Le pilier sculpté',
    text: 'Cette pointe fait partie d’une paroi de gaz et de poussière. Un rayonnement intense et des vents d’étoiles jeunes sculptent la paroi qui borde la cavité.' },
  { id: 'wall', position: [54, 43], title: 'Le bord de la cavité',
    text: 'La crête orangée marque la limite d’une grande cavité dans NGC 3324. Ce relief apparent est une structure de gaz et de poussière au sein de la nébuleuse.' },
  { id: 'stars', position: [86.5, 24.2], title: 'Les étoiles dans le champ',
    text: 'Les points brillants peuplent le champ de NIRCam. La sensibilité de cette caméra infrarouge permet de distinguer de nombreuses étoiles auparavant cachées et même des galaxies en arrière-plan.' },
];

export function WebbAnnotations({ annotation, onSelect }) {
  const selected = points.find(point => point.id === annotation) ?? points[0];
  const asset = art.carina;
  const [imageState, setImageState] = useState('loading');
  return <section className="webb-lab" aria-labelledby="webb-lab-title">
    <figure className="webb-image">
      <div className="webb-surface" style={{ '--fx': selected.position[0] + '%', '--fy': selected.position[1] + '%' }}>
        <picture>
          <source media="(max-width: 850px)" srcSet={asset.src} />
          <img src={carinaDetail} alt={asset.alt} width="1280" height="741"
            onLoad={() => setImageState('ready')} onError={() => setImageState('error')} />
        </picture>
        {imageState !== 'ready' && <p className="webb-availability" role="status">
          {imageState === 'error' ? 'Image indisponible. Les descriptions restent accessibles.' : 'Chargement de l’image…'}
        </p>}
        {imageState === 'ready' && points.map((point, index) => <button key={point.id} type="button" className="webb-point"
          style={{ '--x': point.position[0] + '%', '--y': point.position[1] + '%' }}
          aria-label={point.title} aria-pressed={selected.id === point.id} aria-controls="webb-reading"
          onClick={() => onSelect(point.id)}><span aria-hidden="true">{index + 1}</span></button>)}
        {imageState === 'ready' && <div className="webb-acquisition" aria-hidden="true">
          <div className="webb-frame">
            <svg viewBox="0 0 100 100" focusable="false">
              <path className="webb-frame-brackets" d="M2 24V2h22M76 2h22v22M98 76v22H76M24 98H2V76" />
              <path className="webb-frame-reticle" d="M50 22v10M50 68v10M22 50h10M68 50h10" />
            </svg>
            <span key={selected.id} className="webb-scan" />
          </div>
        </div>}
      </div>
      <Credit asset={asset} />
    </figure>
    <div className="webb-notes">
      <h2 id="webb-lab-title">Lire l’image</h2>
      <p>Repérez trois détails de l’image infrarouge.</p>
      <ol className="webb-choices">{points.map((point, index) => <li key={point.id}>
        <button type="button" aria-pressed={selected.id === point.id} onClick={() => onSelect(point.id)}><span className="webb-choice-index" aria-hidden="true">{index + 1}</span>{point.title}</button>
      </li>)}</ol>
      <div id="webb-reading" aria-live="polite" aria-atomic="true"><h3>{selected.title}</h3><p>{selected.text}</p></div>
      <a href={asset.url}>Consulter la notice scientifique ESA/Webb</a>
    </div>
  </section>;
}
