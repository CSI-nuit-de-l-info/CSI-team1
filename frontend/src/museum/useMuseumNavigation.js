import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { readStorage, saveStorage } from '../../museum.js';
import { readRoute, routeHref } from './navigation.js';

const key = 'horizon2046-last-visit';
const currentHref = () => location.pathname + location.search + location.hash;
const readLocation = () => readRoute(location.search, location.hash);
const accountPages = new Set(['connexion', 'inscription', 'compte']);
let journeys = 0;

function motionAllowed() {
  return typeof document.startViewTransition === 'function' && !document.hidden
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Describes the jump between two museum locations so the transition can
// travel forward or backward in time, step into a room or cross the portal.
export function describeJourney(from, to, yearOf = () => null) {
  const before = yearOf(from);
  const after = yearOf(to);
  let kind = 'drift';
  if (Number.isFinite(before) && Number.isFinite(after) && before !== after) kind = after > before ? 'future' : 'past';
  else if (Number.isFinite(after) && !Number.isFinite(before)) kind = after >= 2026 ? 'future' : 'past';
  else if (to.page === 'room' && (from.page !== 'room' || from.id !== to.id)) kind = 'room';
  else if (to.page === 'home' || accountPages.has(to.page) || from.page === 'home') kind = 'portal';
  return { kind, from: Number.isFinite(before) ? before : null, to: Number.isFinite(after) ? after : null, room: to.page === 'room' ? to.id : null };
}

// Runs a route change inside a View Transition when the browser supports it
// and the visitor accepts motion. The update itself is never delayed.
function travel(kind, update) {
  if (!motionAllowed()) { update(); return; }
  const root = document.documentElement;
  root.dataset.travel = kind;
  const transition = document.startViewTransition(() => flushSync(update));
  // A newer navigation may skip this one; the update has still run.
  transition.ready.catch(() => {});
  transition.finished.finally(() => { if (root.dataset.travel === kind) delete root.dataset.travel; });
}

export function useMuseumNavigation(yearOf) {
  const current = useRef(currentHref());
  const describe = useRef(yearOf);
  describe.current = yearOf;
  const [entry, setEntry] = useState(() => ({ route: readLocation(), initial: true }));
  const [lastVisit, setLastVisit] = useState(() => {
    const saved = readStorage(key, null);
    return typeof saved === 'string' && saved.startsWith('/?') ? saved : null;
  });

  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const restore = event => {
      const href = currentHref();
      if (href === current.current) return;
      current.current = href;
      const route = readLocation();
      const scroll = event.state?.museumScroll;
      setEntry(previous => {
        const journey = { ...describeJourney(previous.route, route, describe.current), id: ++journeys };
        // Between two timeline stops the Chronosphere runs its own temporal
        // jump: no page-level transition, exactly like an in-page selection.
        const betweenStops = previous.route.page === 'timeline' && route.page === 'timeline';
        if (betweenStops) return { route, scroll, journey: { ...journey, kind: 'none' } };
        // Without an animation, change the page in this very render.
        if (!motionAllowed()) return { route, scroll, journey };
        return { ...previous, pending: { route, scroll, journey } };
      });
    };
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    return () => {
      history.scrollRestoration = previous;
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
    };
  }, []);

  // Back/Forward: the browser has already changed the URL; animate the swap.
  useEffect(() => {
    if (!entry.pending) return;
    const { route, scroll, journey, top } = entry.pending;
    travel(journey.kind, () => {
      // The transition applies this update a few frames later; a newer
      // navigation made in between must win over this stale one.
      // `journeys` is the id of the latest navigation requested.
      if (journey.id !== journeys) return;
      setEntry({ route, scroll, journey });
      if (Number.isFinite(scroll)) window.scrollTo({ top: scroll, behavior: 'instant' });
      else if (top) window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }, [entry.pending]);

  useEffect(() => {
    if (!['room', 'exhibit', 'timeline'].includes(entry.route.page)) return;
    const href = routeHref(entry.route);
    setLastVisit(href);
    saveStorage(key, href);
  }, [entry.route]);

  useEffect(() => {
    if (entry.pending || (entry.initial && !entry.route.anchor)) return;
    if (entry.keepPosition) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(entry.route.anchor ?? 'museum-view');
      target?.focus({ preventScroll: true });
      if (Number.isFinite(entry.scroll)) window.scrollTo({ top: entry.scroll, behavior: 'instant' });
      else if (entry.route.anchor) target?.scrollIntoView({ block: 'start', behavior: 'instant' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [entry]);

  const navigate = useCallback((href, options = {}) => {
    const target = new URL(href, location.href);
    const previous = currentHref();
    const next = target.pathname + target.search + target.hash;
    if (previous !== next) {
      history.replaceState({ ...history.state, museumScroll: window.scrollY }, '', previous);
      history.pushState(null, '', next);
    }
    current.current = next;
    const route = readRoute(target.search, target.hash);
    setEntry(previous => {
      const journey = { ...describeJourney(previous.route, route, describe.current), id: ++journeys };
      if (options.keepPosition || previous.route.page === route.page && previous.route.id === route.id) {
        return { route, keepPosition: options.keepPosition, journey: { ...journey, kind: 'none' } };
      }
      if (!motionAllowed()) return { route, journey };
      return { ...previous, pending: { route, journey, top: !route.anchor } };
    });
  }, []);

  return { route: entry.route, navigate, lastVisit, journey: entry.journey };
}
