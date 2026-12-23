import React, { createContext, useContext, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const FARESHARE_TOKENS = {
  light: {
    primary: '#0d7a72',
    primaryHover: '#0a635d',
    contrastText: '#ffffff',
    softBg: 'rgba(13, 122, 114, 0.09)',
    softBorder: 'rgba(13, 122, 114, 0.22)',
    accentText: '#0d7a72',
  },
  dark: {
    primary: '#2dd4bf',
    primaryHover: '#5eead4',
    contrastText: '#042f2e',
    softBg: 'rgba(45, 212, 191, 0.12)',
    softBorder: 'rgba(45, 212, 191, 0.25)',
    accentText: '#5eead4',
  },
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    try {
      localStorage.removeItem('fareshare_accent');
      const stored = localStorage.getItem('fareshare_theme');
      if (stored === 'light' || stored === 'dark') {
        return stored;
      }
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem('fareshare_theme', newTheme);
    } catch {
      // ignore storage errors
    }
  };

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
      root.style.colorScheme = 'light';
    }

    const tokens = FARESHARE_TOKENS[theme];
    root.style.setProperty('--accent-primary', tokens.primary);
    root.style.setProperty('--accent-hover', tokens.primaryHover);
    root.style.setProperty('--accent-contrast', tokens.contrastText);
    root.style.setProperty('--accent-soft', tokens.softBg);
    root.style.setProperty('--accent-border', tokens.softBorder);
    root.style.setProperty('--accent-text', tokens.accentText);
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
