import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
  variant?: 'popover' | 'inline';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  className = '',
  showLabel = false,
  variant = 'popover',
}) => {
  const { theme, setTheme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  if (variant === 'inline') {
    return (
      <div className={`flex items-center justify-between gap-4 ${className}`}>
        <div>
          <span className="text-sm font-semibold text-slate-900 dark:text-white block">
            Appearance
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 block">
            Choose porcelain daylight or dark obsidian surfaces
          </span>
        </div>
        <div className="inline-flex p-1 rounded-xl surface-recessed shrink-0 gap-1">
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-label="Light mode"
            title="Light mode"
            className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center transition cursor-pointer ${
              !isDark
                ? 'segment-active'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Sun className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-label="Dark mode"
            title="Dark mode"
            className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center transition cursor-pointer ${
              isDark
                ? 'segment-active'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Moon className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      id="theme-toggle-btn"
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`min-h-[40px] min-w-[40px] rounded-full inline-flex items-center justify-center transition cursor-pointer btn-secondary tactile-press ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-slate-300" />
      ) : (
        <Moon className="w-4 h-4 text-slate-600" />
      )}
    </button>
  );
};
