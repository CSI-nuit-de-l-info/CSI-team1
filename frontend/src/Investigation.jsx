import React, { useEffect, useRef, useState } from 'react';
import { museum } from './data/museum.js';
import { caseStageView, decisionRecord, publicationPlan } from './investigation/atlasDecisions.js';
import { evaluateEvidence } from './investigation/evaluateEvidence.js';
import { MissionEvidence } from './mission/Mission.jsx';
import './investigation/evidenceNetwork.css';

// Limitation recorded for every scenario piece by decisionRecord() in atlasDecisions.js (displayed, not altered).
const pieceLimitation = 'Pièce du scénario. Sa portée dépend du lieu, de la date et de la méthode décrits.';

function EvidenceRelation({ decision }) {
  // The only relationship present in the data: the piece is listed for this decision
  // (decisionRecord evidence). No support or causal link to a publication is recorded.
  return <div className="evidence-relation">
    <svg viewBox="0 0 40 24" aria-hidden="true" focusable="false"><circle cx="5" cy="12" r="3" /><path d="M9 12h23" pathLength="1" /><path d="M28 7l6 5-6 5" pathLength="1" /></svg>
    <dl>
      <div><dt>Relation enregistrée</dt><dd>Disponible pour la décision «&nbsp;{decision}&nbsp;»</dd></div>
      <div><dt>Lien avec une publication</dt><dd><span aria-hidden="true">? </span>Non déterminé par le dossier</dd></div>
    </dl>
  </div>;
}

function Evidence({ items, headingRef, onDecide, active, onActivate, decision }) {
  const [opened, setOpened] = useState([]);
  return <div className="investigation-evidence dossier-evidence">
    <div className="evidence-header"><h4 tabIndex="-1" ref={headingRef}>Pièces du dossier</h4><span aria-live="polite">{opened.length} / {items.length} consultées</span></div>
    {items.map(item => <details key={item.id} className="evidence-card" data-active={active === item.id || undefined}
      data-piece={item.id.includes("lab") ? "lab" : "archive"} onToggle={event => {
      const open = event.currentTarget.open;
      if (open) setOpened(previous => previous.includes(item.id) ? previous : [...previous, item.id]);
      onActivate(item.id, open);
    }}>
      <summary>
        <span className="evidence-entry"><span className="evidence-title">{item.title}</span>
          <span className="evidence-meta"><span className="evidence-time"><span aria-hidden="true">◷ </span>{item.time}</span>
            <span className="status-tag" data-kind="fiction">Pièce fictive</span></span></span>
        {opened.includes(item.id) && <span className="evidence-seen" aria-label="Consultée">✓</span>}
      </summary>
      <div className="evidence-body">
        <p>{item.detail}</p>
        {active === item.id && decision && <EvidenceRelation decision={decision} />}
        <p className="evidence-limit"><span aria-hidden="true">△ </span><strong>Limite</strong> {pieceLimitation}</p>
      </div>
    </details>)}
    {onDecide && <button type="button" onClick={onDecide}>Passer à la décision</button>}
  </div>;
}

export function Investigation({ onComplete, mission }) {
  const [stage, setStage] = useState(() => mission?.checkpoint?.stage ?? null);
  const [selected, setSelected] = useState('');
  const [history, setHistory] = useState(() => mission?.checkpoint?.history ?? []);
  const [result, setResult] = useState(() => mission?.checkpoint?.result ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [source, setSource] = useState(() => mission?.checkpoint?.source ?? null);
  // Presentation only: the piece being examined, and the decision just saved (never set on restore or error).
  const [activePiece, setActivePiece] = useState(null);
  const [savedNow, setSavedNow] = useState(null);
  const restored = useRef(Boolean(mission?.checkpoint));
  const focus = useRef(null);
  const evidenceHeading = useRef(null);
  const journal = useRef(null);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const context = mission ? evaluateEvidence(mission) : null;
  const view = stage ? caseStageView(stage, context, history) : null;
  const choice = view?.choices.find(item => item.id === selected);
  const plan = choice ? publicationPlan(stage.id, choice, context, history) : null;
  const lastDecision = history.at(-1);
  const examined = view?.evidence.find(item => item.id === activePiece);
  const fresh = Boolean(result && savedNow === history.length);

  function show(element) {
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'nearest' });
  }

  useEffect(() => {
    if (restored.current) { restored.current = false; return; }
    if (result) show(focus.current);
    else if (stage) show(evidenceHeading.current);
  }, [stage, result]);

  async function start() {
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const { data, source } = await museum.investigation({ signal: controller.signal });
      if (controller.signal.aborted) return;
      mission?.onRestart();
      setHistory([]);
      setStage(data);
      setSource(source);
      setSelected('');
      setResult(null);
    } catch {
      if (!controller.signal.aborted) setError('Le dossier n’a pas pu être chargé. Réessayez.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !choice) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const { data: outcome, source: resultSource } = await museum.resolve(
        { stage: stage.id, choice: choice.id },
        { mode: source === 'offline' ? 'offline' : 'auto', signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setSource(resultSource);
      const nextHistory = [...history, decisionRecord(stage, choice, outcome, context, history)];
      setHistory(nextHistory);
      mission?.onCheckpoint({ stage, result: outcome, source: resultSource, history: nextHistory });
      setResult(outcome);
      setSavedNow(nextHistory.length);
      if (!outcome.next && !mission) onComplete({ history: nextHistory, source: resultSource });
    } catch (error) {
      if (controller.signal.aborted) return;
      setError(error.code === 'rejected'
        ? 'Ce choix a été refusé. Vérifiez votre sélection ou rouvrez le dossier.'
        : 'Le dossier et la démonstration ne répondent pas. Votre choix est conservé.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function continueVisit() {
    setStage(result.next);
    setSelected('');
    setResult(null);
  }

  return <section className="investigation section" id="enquete" tabIndex="-1">
    <div className="wrap">
      <header className="dossier-cover">
        <div><p className="eyebrow">Atlas du littoral · Dossier fictif · 2046</p><h2>Une plage sous surveillance</h2>
          <p>Reconstituez ce qui s’est passé à la jetée avant de publier.</p></div>
        <svg viewBox="0 0 300 140" aria-hidden="true" fill="none" stroke="currentColor"><path d="M0 105Q57 48 118 91T300 37M0 119Q61 66 124 103T300 52M0 135Q88 90 143 120T300 71" opacity=".55"/><circle cx="178" cy="73" r="25"/><path d="M178 33v15m0 50v15m-40-40h16m49 0h16"/><circle cx="178" cy="73" r="5" fill="currentColor"/></svg>
      </header>
      <div className="investigation-grid mt-7 grid items-start gap-[clamp(1rem,5vw,4rem)] min-[651px]:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div>
          <p>Vous tenez le registre public d’un atlas du littoral. Ouvrez les pièces du dossier pour comprendre ce qui s’est passé, puis choisissez la publication que les habitants verront.</p>
          {mission && <div className="mission-activity">
            <p className="eyebrow">Pièce associée au voyage</p>
            <p>Comme au Namib, vérifiez quand et où l’information a été recueillie avant de l’utiliser. Le dossier du scénario garde ses propres pièces.</p>
            <ol className="dossier-trail" aria-label="Chronologie des pièces sélectionnées">
              {[mission.observation, mission.device.evidence].sort((a,b) => a.timestamp.localeCompare(b.timestamp)).map(item =>
                <li key={item.id} data-piece={item.type}><MissionEvidence evidence={item} /></li>)}
            </ol>
            <h4>Ce que le dossier permet de dire</h4>
            <ul className="atlas-assessment">{context.notes.map(note => <li key={note}>{note}</li>)}</ul>
            <a className="mission-index-link" href="#mission-navigation">Étapes de la mission</a>
          </div>}
          {stage && <Evidence key={stage.id} items={view.evidence} headingRef={evidenceHeading}
            active={examined?.id} decision={result ? lastDecision?.stage : view.title}
            onActivate={(id, open) => setActivePiece(current => open ? id : current === id ? null : current)}
            onDecide={result ? undefined : () => show(focus.current)} />}
          {history.length > 0 && <details className="investigation-log" ref={journal}><summary>Journal des décisions ({history.length})</summary>
            <ol>{history.map(item => <li key={item.sequence}>
              <strong>{item.stage} · {item.choice}</strong>
              <p><strong>Publication</strong> {item.wording}</p>
              <p><strong>Conséquence</strong> {item.consequence}</p>
              <p><strong>Pourquoi</strong> {item.reasoning}</p>
              <p><strong>Autre action possible</strong> {item.alternative}</p>
              <details><summary>Pièces disponibles à cette décision</summary>
                <ul>{item.evidence.map(record => <li key={record.id}>
                  <strong>{record.source}</strong>{record.timestamp && ' · ' + record.timestamp}
                  {record.assessment && ' · ' + record.assessment}
                  <p>{record.description}</p><p className="muted">{record.limitations}</p>
                </li>)}</ul>
              </details>
            </li>)}</ol>
          </details>}
        </div>
        <div className="panel investigation-console dossier-console">
          <p className="eyebrow">Atlas du littoral · Dossier interactif</p>
          {source === 'offline' && <p className="case-mode" role="status">
            <strong>Démonstration hors ligne.</strong> Les décisions de ce dossier sont traitées sur cet appareil.
          </p>}
          {stage && <div className="case-progress">
            <p className="case-step">{history.length === 2 ? 'Bilan' : 'Étape ' + (result ? history.length : history.length + 1) + ' sur 2'}</p>
            <label htmlFor="case-progress">{history.length} / 2 décisions publiées</label>
            <progress id="case-progress" value={history.length} max={2} />
          </div>}
          {!stage ? <><h3>Ouvrir le dossier</h3><p>Une observation vient d’arriver et la commune attend votre publication.</p>
            <button type="button" className="primary" disabled={busy} onClick={start}>{busy ? 'Chargement…' : 'Commencer l’enquête'}</button></> :
            result ? <div className="scene" key={stage.id + '-result'} data-fresh={fresh || undefined}>
              {result.outcome && <p className="eyebrow">Enquête terminée</p>}
              <h3 ref={focus} tabIndex="-1">{lastDecision.ending || 'Conséquence de votre choix'}</h3>
              <p className="journal-mark"><span aria-hidden="true">◆ </span>Décision {history.length} consignée au journal</p>
              <p className="decision-feedback">{lastDecision.consequence}</p>
              {context && <><p className="published-wording"><strong>Publié dans l’atlas</strong><br />{lastDecision.wording}</p>
                <p>{lastDecision.reasoning}</p><p className="muted">Autre action possible : {lastDecision.alternative}</p></>}
              {result.next
                ? <button type="button" className="primary" onClick={continueVisit}>Poursuivre le dossier</button>
                : <div className="case-actions">
                  <button type="button" className="primary" onClick={() => {
                    journal.current.open = true;
                    show(journal.current.querySelector('summary'));
                  }}>Relire mes décisions</button>
                  <button type="button" disabled={busy} onClick={start}>Rejouer l’enquête</button>
                </div>}
            </div> : <form className="scene" key={stage.id} onSubmit={submit}>
              <h3 ref={focus} tabIndex="-1" data-linked={examined ? true : undefined}>{view.title}</h3><p>{view.prompt}</p>
              {examined && <p className="evidence-link-note"><span aria-hidden="true">▣ </span>Pièce examinée : <strong>{examined.title}</strong>.
                {' '}Disponible pour cette décision ; son lien avec une publication n’est pas déterminé par le dossier.</p>}
              <button type="button" className="case-back" onClick={() => show(evidenceHeading.current)}>Revenir aux pièces</button>
              <fieldset disabled={busy}><legend>Choisissez une publication</legend>
                {view.choices.map(item => <label className="choice" key={item.id}>
                  <input type="radio" name="decision" value={item.id} checked={selected === item.id} onChange={() => setSelected(item.id)} required />
                  <span>{item.label}</span></label>)}
              </fieldset>
              <div className="case-preview" aria-live="polite" aria-atomic="true">
                {choice ? <><strong>Aperçu dans l’atlas</strong><p>{plan?.wording ?? choice.preview}</p></> : <p className="muted">Choisissez une option pour prévisualiser la publication.</p>}
              </div>
              <button className="primary" type="submit" disabled={busy || !choice}>{busy ? 'Publication…' : 'Publier dans l’atlas'}</button>
            </form>}
          <p className="notice" role="status">{error}</p>
        </div>
      </div>
    </div>
  </section>;
}
