import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccentTheme, WeekStartsOn } from '../types';

export type ThemeMode = 'light' | 'dark';
export type TableDensity = 'comfortable' | 'compact';
export type SidebarDefaultState = 'expanded' | 'collapsed';

export interface AccentPalette {
  id: AccentTheme;
  label: string;
  swatchHex: string;
  accent: string;
  accentEnd: string;
  accentHover: string;
  accentSoftLight: string;
  accentSoftDark: string;
  accentTextLight: string;
  accentTextDark: string;
  shellBgLight: string;
  sidebarBgLight: string;
  notifCardLight: string;
  heroFrom: string;
  heroTo: string;
}

export const ACCENT_PALETTES: Record<AccentTheme, AccentPalette> = {
  forest: {
    id: 'forest',
    label: 'Forest',
    swatchHex: '#155734',
    accent: '#155734',
    accentEnd: '#207245',
    accentHover: '#11472A',
    accentSoftLight: '#E8F2EC',
    accentSoftDark: 'rgba(32, 114, 69, 0.22)',
    accentTextLight: '#14532D',
    accentTextDark: '#6EE7B7',
    shellBgLight: '#F4F6F4',
    sidebarBgLight: '#F8FAF8',
    notifCardLight: '#EBF1ED',
    heroFrom: '#0F3B24',
    heroTo: '#1A5D39',
  },
  ocean: {
    id: 'ocean',
    label: 'Ocean',
    swatchHex: '#1D4ED8',
    accent: '#1D4ED8',
    accentEnd: '#2563EB',
    accentHover: '#1E40AF',
    accentSoftLight: '#EBF1FC',
    accentSoftDark: 'rgba(37, 99, 235, 0.22)',
    accentTextLight: '#1E40AF',
    accentTextDark: '#93C5FD',
    shellBgLight: '#F4F7FA',
    sidebarBgLight: '#F8FAFC',
    notifCardLight: '#EDF2FA',
    heroFrom: '#102A63',
    heroTo: '#1D4ED8',
  },
  teal: {
    id: 'teal',
    label: 'Teal',
    swatchHex: '#0F766E',
    accent: '#0F766E',
    accentEnd: '#0D9488',
    accentHover: '#115E59',
    accentSoftLight: '#E6F4F2',
    accentSoftDark: 'rgba(13, 148, 136, 0.22)',
    accentTextLight: '#0F766E',
    accentTextDark: '#5EEAD4',
    shellBgLight: '#F3F8F7',
    sidebarBgLight: '#F7FAFA',
    notifCardLight: '#EAF3F1',
    heroFrom: '#0B423E',
    heroTo: '#0F766E',
  },
  ember: {
    id: 'ember',
    label: 'Ember',
    swatchHex: '#B44419',
    accent: '#B44419',
    accentEnd: '#D9531E',
    accentHover: '#9A3412',
    accentSoftLight: '#F9EDE7',
    accentSoftDark: 'rgba(217, 83, 30, 0.22)',
    accentTextLight: '#9A3412',
    accentTextDark: '#FDBA74',
    shellBgLight: '#FAF6F4',
    sidebarBgLight: '#FCF9F8',
    notifCardLight: '#F7EFEA',
    heroFrom: '#591D0B',
    heroTo: '#A63A14',
  },
};

export interface WorkspaceAppearanceSettings {
  theme: ThemeMode;
  accent: AccentTheme;
  weekStartsOn: WeekStartsOn;
  tableDensity: TableDensity;
  sidebarDefault: SidebarDefaultState;
}

const STORAGE_KEY = 'quizora_workspace_settings';

const DEFAULT_SETTINGS: WorkspaceAppearanceSettings = {
  theme: 'light',
  accent: 'forest',
  weekStartsOn: 'monday',
  tableDensity: 'comfortable',
  sidebarDefault: 'expanded',
};

function isValidAccent(val: unknown): val is AccentTheme {
  return val === 'forest' || val === 'ocean' || val === 'teal' || val === 'ember';
}

function readStoredSettings(): WorkspaceAppearanceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WorkspaceAppearanceSettings>;
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      accent: isValidAccent(parsed.accent) ? parsed.accent : 'forest',
      weekStartsOn: parsed.weekStartsOn === 'sunday' ? 'sunday' : 'monday',
      tableDensity: parsed.tableDensity === 'compact' ? 'compact' : 'comfortable',
      sidebarDefault:
        parsed.sidebarDefault === 'collapsed' ? 'collapsed' : 'expanded',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function applySettingsToDom(settings: WorkspaceAppearanceSettings): void {
  const root = document.documentElement;
  const isDark = settings.theme === 'dark';
  const palette = ACCENT_PALETTES[settings.accent] ?? ACCENT_PALETTES.forest;

  root.classList.toggle('dark', isDark);
  root.dataset.theme = settings.theme;
  root.dataset.accent = settings.accent;
  root.dataset.weekStartsOn = settings.weekStartsOn;
  root.dataset.density = settings.tableDensity;
  root.dataset.sidebarDefault = settings.sidebarDefault;

  root.style.setProperty('--q-accent', palette.accent);
  root.style.setProperty('--q-accent-end', palette.accentEnd);
  root.style.setProperty('--q-accent-hover', palette.accentHover);
  root.style.setProperty(
    '--q-accent-soft',
    isDark ? palette.accentSoftDark : palette.accentSoftLight,
  );
  root.style.setProperty(
    '--q-accent-text',
    isDark ? palette.accentTextDark : palette.accentTextLight,
  );
  root.style.setProperty(
    '--q-header-bg',
    isDark ? '#131815' : '#FFFFFF',
  );
  root.style.setProperty(
    '--q-shell-bg',
    isDark ? '#0B0E0C' : palette.shellBgLight,
  );
  root.style.setProperty(
    '--q-sidebar-bg',
    isDark ? '#101512' : palette.sidebarBgLight,
  );
  root.style.setProperty(
    '--q-notif-card',
    isDark ? '#19211D' : palette.notifCardLight,
  );
  root.style.setProperty('--q-hero-from', palette.heroFrom);
  root.style.setProperty('--q-hero-to', palette.heroTo);
}

interface WorkspaceSettingsContextValue {
  settings: WorkspaceAppearanceSettings;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentTheme) => void;
  setWeekStartsOn: (day: WeekStartsOn) => void;
  setTableDensity: (density: TableDensity) => void;
  setSidebarDefault: (state: SidebarDefaultState) => void;
  resetAppearance: () => void;
}

const WorkspaceSettingsContext = createContext<
  WorkspaceSettingsContextValue | undefined
>(undefined);

export const WorkspaceSettingsProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [settings, setSettings] = useState<WorkspaceAppearanceSettings>(() => {
    const initial = readStoredSettings();
    applySettingsToDom(initial);
    return initial;
  });

  useEffect(() => {
    applySettingsToDom(settings);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota restrictions
    }
  }, [settings]);

  const setTheme = (theme: ThemeMode) =>
    setSettings((prev) => ({ ...prev, theme }));

  const setAccent = (accent: AccentTheme) =>
    setSettings((prev) => ({ ...prev, accent }));

  const setWeekStartsOn = (weekStartsOn: WeekStartsOn) =>
    setSettings((prev) => ({ ...prev, weekStartsOn }));

  const setTableDensity = (tableDensity: TableDensity) =>
    setSettings((prev) => ({ ...prev, tableDensity }));

  const setSidebarDefault = (sidebarDefault: SidebarDefaultState) =>
    setSettings((prev) => ({ ...prev, sidebarDefault }));

  const resetAppearance = () => setSettings(DEFAULT_SETTINGS);

  return (
    <WorkspaceSettingsContext.Provider
      value={{
        settings,
        setTheme,
        setAccent,
        setWeekStartsOn,
        setTableDensity,
        setSidebarDefault,
        resetAppearance,
      }}
    >
      {children}
    </WorkspaceSettingsContext.Provider>
  );
};

export function useWorkspaceSettings() {
  const ctx = useContext(WorkspaceSettingsContext);
  if (!ctx) {
    throw new Error(
      'useWorkspaceSettings must be used within WorkspaceSettingsProvider',
    );
  }
  return ctx;
}
