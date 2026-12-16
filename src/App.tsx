import { useEffect, useState } from 'react';
import { LeitoraWorkspace } from './components/LeitoraWorkspace';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnlinePortal } from './components/OnlinePortal';

const THEME_STORAGE_KEY = 'leitora_office_theme';
const MODE_STORAGE_KEY = 'leitora_office_view_mode';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const [mode, setMode] = useState<'portal' | 'reader'>(() => {
    try {
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      if (isStandalone) return 'reader';
      const saved = localStorage.getItem(MODE_STORAGE_KEY);
      if (saved === 'reader' || saved === 'portal') return saved;
    } catch {
      // ignore
    }
    return 'portal';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, [mode]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <>
      {mode === 'reader' ? (
        <LeitoraWorkspace
          theme={theme}
          onToggleTheme={toggleTheme}
          onBackToPortal={() => setMode('portal')}
        />
      ) : (
        <OnlinePortal
          theme={theme}
          onToggleTheme={toggleTheme}
          onLaunchReader={() => setMode('reader')}
        />
      )}
      <OfflineIndicator />
    </>
  );
}
