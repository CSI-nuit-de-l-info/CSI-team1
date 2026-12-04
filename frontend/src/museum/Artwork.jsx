import React, { useEffect, useRef, useState } from 'react';
import { art, conceptualScenes } from './art.js';

export function Credit({ asset }) {
  return <figcaption className="museum-credit">{asset.caption} · <a href={asset.url}>{asset.credit}</a></figcaption>;
}

// Visible classification for non-documentary media. Documentary photographs keep
// only their original credit line.
const mediaKindLabels = { diagram: 'Illustration conceptuelle', projection: 'Projection fictive' };

function MediaKind({ kind }) {
  return <span className="art-kind" data-art-kind={kind}>{mediaKindLabels[kind]}</span>;
}

function Illustration({ kind }) {
  const shapes = {
    biology: <><path d="M65 229C135 95 214 264 284 127S406 143 446 81" strokeWidth="8" opacity=".75"/><path d="M95 226C165 92 244 261 314 124S436 140 476 78" opacity=".6"/><circle cx="128" cy="152" r="40"/><circle cx="335" cy="224" r="64" fill="currentColor" fillOpacity=".12"/><circle cx="335" cy="224" r="22"/></>,
    compute: <><path d="M105 56h290v228H105z M105 112h290m-290 56h290m-290 56h290M178 56v228m72-228v228m72-228v228"/><circle cx="178" cy="112" r="17" fill="currentColor"/><circle cx="322" cy="224" r="17"/><circle cx="250" cy="168" r="17" fill="currentColor"/></>,
    signal: <><path d="M35 181L155 181L162 175 172 189 184 169 196 199 207 159 218 207 232 150 248 220 263 117 277 247 288 95 302 259 315 130 332 204 346 159 366 185 459 181"/><path opacity=".45" d="M35 215H459M35 145H459"/></>,
    climate: <><circle cx="250" cy="174" r="98"/><ellipse cx="250" cy="174" rx="51" ry="98"/><path d="M152 174h196M177 119h146M177 230h146"/><path d="M64 249h78m216-145h78M105 237l-12 12 12 12m287-169 12 12-12 12"/></>,
    orbit: <><ellipse cx="250" cy="174" rx="164" ry="76" transform="rotate(-19 250 174)"/><ellipse cx="250" cy="174" rx="142" ry="105" transform="rotate(19 250 174)" opacity=".6" strokeDasharray="5 8"/><circle cx="250" cy="174" r="32" fill="currentColor" fillOpacity=".22"/><circle cx="399" cy="106" r="12" fill="currentColor"/></>,
  };
  return <svg className="art-media" viewBox="0 0 500 340" role="img" aria-label="Schéma original du musée, illustration conceptuelle" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M28 27h32m-32 0v32m444-32h-32m32 0v32M28 313h32m-32 0v-32m444 32h-32m32 0v-32" opacity=".5"/>
    {shapes[kind] ?? shapes.orbit}
  </svg>;
}

export function Artwork({ name, className = '', deferImage = false, children }) {
  const figure = useRef(null);
  const [nearViewport, setNearViewport] = useState(false);
  useEffect(() => {
    if (!deferImage || nearViewport) return;
    if (!('IntersectionObserver' in window)) {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: '120px' });
    observer.observe(figure.current);
    return () => observer.disconnect();
  }, [deferImage, nearViewport]);

  const asset = art[name] ?? conceptualScenes[name];
  const mediaKind = asset?.kind ?? 'diagram';
  return <figure ref={figure} className={'museum-art museum-art-' + (name ?? 'orbit') + ' ' + className} data-media-kind={mediaKind}>
    {asset ? ((!deferImage || nearViewport) && <img className="art-media" src={asset.src} alt={asset.alt}
      width={asset.width} height={asset.height} decoding="async" />) : <Illustration kind={name} />}
    {children}
    {art[name] ? <Credit asset={asset} /> : mediaKind === 'projection' ? <figcaption className="museum-credit">
      <MediaKind kind="projection" /> · provenance en cours de vérification
    </figcaption> : <figcaption className="museum-credit">
      <MediaKind kind="diagram" /> · Horizon 2046{name === 'dart' && ' · Échelles non respectées'}
    </figcaption>}
  </figure>;
}
