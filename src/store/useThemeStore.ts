import { create } from 'zustand';

type Theme = 'dark' | 'light';

interface ThemeState {
  theme: Theme;
  toggleTheme: () => void;
  _load: () => void;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  // Also keep a class for any Tailwind dark: variants
  if (theme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
  }
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: 'light',

  _load: () => {
    try {
      const saved = localStorage.getItem('workflow_theme') as Theme | null;
      const theme: Theme = saved === 'dark' ? 'dark' : 'light';
      applyTheme(theme);
      set({ theme });
    } catch {
      // SSR safe — do nothing
    }
  },

  toggleTheme: () => {
    set((state) => {
      const next: Theme = state.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('workflow_theme', next);
        applyTheme(next);
      } catch { /* storage quota */ }
      return { theme: next };
    });
  },
}));
