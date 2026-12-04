import React from 'react';
import { routeHref } from './navigation.js';

export function MuseumLink({ route, href = routeHref(route), navigate, keepPosition, onClick, children, ...props }) {
  return <a {...props} href={href} onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href, { keepPosition });
  }}>{children}</a>;
}

export function ExhibitLink({ exhibit, back, ...props }) {
  return <MuseumLink route={{ page: 'exhibit', id: exhibit.id, back }} {...props} />;
}
