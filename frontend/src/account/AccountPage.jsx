import React, { useEffect, useId, useRef, useState } from 'react';
import carina from '../../assets/carina-gallery.webp';
import { MuseumLink } from '../museum/Links.jsx';

const syncLabels = {
  idle: 'Synchronisation en attente',
  pending: 'Enregistrement…',
  saved: 'Progression enregistrée sur votre compte',
  error: 'Enregistrement impossible pour le moment. Votre progression reste conservée sur cet appareil.',
};
const fieldNames = ['username', 'password', 'displayName', 'confirm'];

function errorText(error) {
  if (!error) return '';
  if (error.code === 'unavailable' || error.code === 'timeout') return 'Le serveur du musée ne répond pas. Réessayez dans un instant.';
  return error.message && error.message !== error.code ? error.message : 'La demande n’a pas abouti. Vérifiez les champs et réessayez.';
}

function Field({ id, label, error, hint, adornment, ...input }) {
  const hintId = hint ? id + '-hint' : undefined;
  const errorId = error ? id + '-error' : undefined;
  return <div className="account-field">
    <label htmlFor={id}>{label}</label>
    <div className="account-input">
      <input id={id} aria-invalid={error ? 'true' : undefined} aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined} {...input} />
      {adornment}
    </div>
    {hint && <p id={hintId} className="account-hint">{hint}</p>}
    {error && <p id={errorId} className="account-field-error">{error}</p>}
  </div>;
}

function PasswordField(props) {
  const [visible, setVisible] = useState(false);
  return <Field {...props} type={visible ? 'text' : 'password'} adornment={
    <button type="button" className="account-reveal" aria-pressed={visible} aria-controls={props.id} onClick={() => setVisible(value => !value)}>
      {visible ? 'Masquer' : 'Afficher'}<span className="sr"> le mot de passe</span>
    </button>} />;
}

function Credentials({ account, signup, navigate, hasJourney, onDone }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [keep, setKeep] = useState(true);
  const firstField = useRef(null);
  const fields = error?.fields ?? {};

  useEffect(() => { setError(null); firstField.current?.focus({ preventScroll: true }); }, [signup]);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const { confirm, ...values } = Object.fromEntries(fieldNames.map(key => [key, String(form.get(key) ?? '')]));
    if (signup && confirm !== values.password) {
      setError({ fields: { confirm: 'Les deux mots de passe ne correspondent pas.' } });
      event.currentTarget.elements.confirm.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (signup) await account.signUp({ ...values, keep: keep && hasJourney });
      else await account.signIn(values);
      onDone();
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  }

  return <>
    <nav className="account-switch" aria-label="Accès au compte">
      <MuseumLink route={{ page: 'connexion' }} navigate={navigate} aria-current={!signup ? 'page' : undefined}>Se connecter</MuseumLink>
      <MuseumLink route={{ page: 'inscription' }} navigate={navigate} aria-current={signup ? 'page' : undefined}>Créer un compte</MuseumLink>
    </nav>
    <header className="account-heading">
      <p className="eyebrow">{signup ? 'Nouveau visiteur' : 'Bon retour'}</p>
      <h1 id="account-title" tabIndex="-1">{signup ? 'Créer votre carnet de visiteur' : 'Reprendre votre voyage'}</h1>
      <p className="account-lede">{signup
        ? 'Votre passeport, vos missions et vos décisions vous suivent sur tous vos appareils.'
        : 'Connectez-vous pour retrouver votre visite exactement là où vous l’aviez laissée.'}</p>
    </header>
    <form className="account-form" onSubmit={submit}>
      <Field id={id + '-user'} name="username" label="Nom d’utilisateur" required minLength={signup ? 3 : 1} maxLength={signup ? 30 : 150}
        autoComplete="username" autoCapitalize="none" spellCheck="false" error={fields.username} ref={firstField}
        hint={signup ? '3 à 30 caractères : lettres, chiffres, point, tiret.' : undefined} />
      {signup && <Field id={id + '-name'} name="displayName" label="Nom affiché" maxLength={40} autoComplete="nickname"
        hint="Facultatif. Il apparaît sur votre passeport." error={fields.displayName} />}
      <PasswordField id={id + '-password'} name="password" label="Mot de passe" required minLength={signup ? 8 : 1} maxLength={128}
        autoComplete={signup ? 'new-password' : 'current-password'} error={fields.password}
        hint={signup ? 'Au moins 8 caractères, pas uniquement des chiffres.' : undefined} />
      {signup && <PasswordField id={id + '-confirm'} name="confirm" label="Confirmer le mot de passe" required maxLength={128}
        autoComplete="new-password" error={fields.confirm} />}
      {signup && hasJourney && <label className="account-check">
        <input type="checkbox" checked={keep} onChange={event => setKeep(event.target.checked)} />
        <span>Garder la visite déjà commencée sur cet appareil</span>
      </label>}
      <p className="account-error" role="alert">{!error ? '' : fieldNames.some(key => fields[key])
        ? 'Vérifiez les champs signalés.' : errorText(error)}</p>
      <button className="primary account-submit" type="submit" disabled={busy}>
        {busy ? 'Ouverture du portail…' : signup ? 'Créer mon compte' : 'Me connecter'}
      </button>
    </form>
    <p className="account-alt">{signup ? 'Déjà un carnet ? ' : 'Première visite ? '}
      <MuseumLink route={{ page: signup ? 'connexion' : 'inscription' }} navigate={navigate}>{signup ? 'Se connecter' : 'Créer un compte'}</MuseumLink>
      {' · '}<MuseumLink route={{ page: 'home' }} navigate={navigate}>Continuer sans compte</MuseumLink>
    </p>
    <p className="account-privacy">Aucune adresse e-mail n’est demandée. Le compte enregistre uniquement votre progression dans le musée.</p>
  </>;
}

function Profile({ account, onDone }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const id = useId();

  async function run(action) {
    setBusy(true);
    setError(null);
    try { await action(); onDone(); }
    catch (failure) { setError(failure); setBusy(false); }
  }

  return <>
    <header className="account-heading">
      <p className="eyebrow">Carnet de visiteur</p>
      <h1 id="account-title" tabIndex="-1">{account.user.displayName}</h1>
      <p className="account-lede">Connecté·e en tant que <strong>{account.user.username}</strong>.</p>
    </header>
    <p className="account-sync" data-state={account.sync} role="status">{syncLabels[account.sync]}</p>
    <p className="account-privacy">À la déconnexion, la progression est retirée de cet appareil et reste disponible sur votre compte.</p>
    <div className="account-actions">
      <button className="primary" type="button" disabled={busy} onClick={() => run(account.signOut)}>Se déconnecter</button>
      {!confirming && <button type="button" className="account-danger" onClick={() => setConfirming(true)}>Supprimer mon compte…</button>}
    </div>
    {confirming && <form className="account-form account-delete" onSubmit={event => {
      event.preventDefault();
      const password = String(new FormData(event.currentTarget).get('password') ?? '');
      run(() => account.remove(password));
    }}>
      <p><strong>Suppression définitive.</strong> Votre compte et la progression enregistrée seront effacés. Confirmez avec votre mot de passe.</p>
      <Field id={id + '-confirm'} name="password" type="password" label="Mot de passe" required autoComplete="current-password"
        error={error?.fields?.password} autoFocus />
      <div className="account-actions">
        <button type="submit" className="account-danger" disabled={busy}>Supprimer définitivement</button>
        <button type="button" onClick={() => { setConfirming(false); setError(null); }}>Annuler</button>
      </div>
    </form>}
    <p className="account-error" role="alert">{error && !error.fields?.password ? errorText(error) : ''}</p>
  </>;
}

function Unavailable({ account }) {
  return <>
    <header className="account-heading">
      <p className="eyebrow">Connexion</p>
      <h1 id="account-title" tabIndex="-1">Serveur du musée injoignable</h1>
      <p className="account-lede">La connexion et la création de compte passent par le serveur du musée, qui ne répond pas. La visite reste complète et votre progression est conservée sur cet appareil.</p>
    </header>
    <p className="account-hint">En développement, lancez <code>npm run dev</code> dans <code>frontend/</code> : le serveur démarre automatiquement.</p>
    <div className="account-actions">
      <button className="primary" type="button" disabled={account.status === 'checking'} onClick={account.retry}>
        {account.status === 'checking' ? 'Connexion…' : 'Réessayer la connexion'}</button>
    </div>
    <p className="account-error" role="status">{account.status === 'unavailable' && account.retried ? 'Toujours injoignable.' : ''}</p>
  </>;
}

export function AccountPage({ account, page, navigate, hasJourney, onDone }) {
  const member = account.status === 'member';
  const offline = account.status === 'unavailable' || (account.status === 'checking' && account.retried);
  return <section className="account-page" aria-labelledby="account-title">
    <aside className="account-visual" aria-hidden="true" style={{ '--account-art': 'url(' + carina + ')' }}>
      <div className="account-portal"><span /><span /><span /><span /></div>
      <div className="account-visual-copy">
        <p className="account-visual-brand">✳ HORIZON <strong>2046</strong></p>
        <p className="account-visual-quote">Le futur ne se visite pas.<br /><em>Il se construit.</em></p>
        <ul>
          <li>Votre passeport des héritages, sur tous vos appareils</li>
          <li>La mission guidée reprend là où vous l’avez laissée</li>
          <li>Aucune adresse e-mail, aucune publicité</li>
        </ul>
      </div>
    </aside>
    <div className="account-panel">
      {member ? <Profile account={account} onDone={onDone} />
        : offline ? <Unavailable account={account} />
          : account.status === 'checking' ? <p className="account-lede" role="status">Ouverture du portail…</p>
            : <Credentials account={account} signup={page === 'inscription'} navigate={navigate} hasJourney={hasJourney} onDone={onDone} />}
    </div>
  </section>;
}

export function AccountButton({ account, navigate, active }) {
  const member = account.status === 'member';
  const label = member ? account.user.displayName : 'Se connecter';
  return <MuseumLink className="account-button" data-state={account.status} route={{ page: member ? 'compte' : 'connexion' }} navigate={navigate}
    aria-current={active ? 'page' : undefined} aria-label={member ? 'Mon compte : ' + account.user.displayName : 'Se connecter'}>
    <span aria-hidden="true" className="account-avatar">{member ? account.user.displayName.slice(0, 1).toUpperCase()
      : <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>}</span>
    <span className="account-button-label">{label}</span>
  </MuseumLink>;
}
