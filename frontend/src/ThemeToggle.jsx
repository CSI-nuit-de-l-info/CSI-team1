import React, { useEffect, useState } from 'react';
import { readStorage, saveStorage } from '../museum.js';

export function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: light)');
    function followSystem(event) {
      const saved = readStorage('horizon2046-theme', null);
      if (saved !== 'light' && saved !== 'dark') setTheme(event.matches ? 'light' : 'dark');
    }
    media.addEventListener('change', followSystem);
    return () => media.removeEventListener('change', followSystem);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f2f4f8' : '#070b16';
  }, [theme]);

  const next = theme === 'dark' ? 'light' : 'dark';
  const action = next === 'light' ? 'Activer le thème clair' : 'Activer le thème sombre';

  return <button className="theme-toggle" type="button" aria-label={action} title={action}
    onClick={() => {
      saveStorage('horizon2046-theme', next);
      setTheme(next);
    }}>
    <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span> {theme === 'dark' ? 'Thème clair' : 'Thème sombre'}
  </button>;
}
