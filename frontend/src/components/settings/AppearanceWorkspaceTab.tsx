import React from 'react';
import {
  Check,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Rows3,
  Sun,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  ACCENT_PALETTES,
  SidebarDefaultState,
  TableDensity,
  ThemeMode,
  useWorkspaceSettings,
} from '../../context/WorkspaceSettingsContext';
import { AccentTheme, User, WeekStartsOn } from '../../types';

const ACCENT_ORDER: AccentTheme[] = ['forest', 'ocean', 'teal', 'ember'];

export const AppearanceWorkspaceTab: React.FC = () => {
  const { user, updateUser } = useAuth();
  const {
    settings,
    setTheme,
    setAccent,
    setWeekStartsOn,
    setTableDensity,
    setSidebarDefault,
    resetAppearance,
  } = useWorkspaceSettings();
  const { showToast } = useToast();

  const syncPref = async (patch: Record<string, unknown>) => {
    if (!user) return;
    try {
      const { data } = await api.patch<User>('/auth/profile', {
        preferences: patch,
      });
      updateUser(data);
    } catch {
      // Keep local workspace preference snappy even if offline
    }
  };

  const handleThemeSelect = (next: ThemeMode) => {
    setTheme(next);
    showToast(
      'success',
      next === 'dark' ? 'Dark Mode Active' : 'Light Mode Active',
      'Workspace surface updated immediately.',
    );
  };

  const handleAccentSelect = (next: AccentTheme) => {
    setAccent(next);
    void syncPref({ accent: next });
    showToast(
      'success',
      `Accent: ${ACCENT_PALETTES[next].label}`,
      'Workspace accent re-tinted across panels.',
    );
  };

  const handleWeekStartSelect = (next: WeekStartsOn) => {
    setWeekStartsOn(next);
    void syncPref({ weekStartsOn: next });
  };

  const handleDensitySelect = (next: TableDensity) => {
    setTableDensity(next);
    showToast(
      'success',
      `Table Density: ${next === 'compact' ? 'Compact' : 'Comfortable'}`,
      'Applied across all portal data tables.',
    );
  };

  const handleSidebarSelect = (next: SidebarDefaultState) => {
    setSidebarDefault(next);
    showToast(
      'success',
      `Sidebar Default: ${next === 'collapsed' ? 'Collapsed' : 'Expanded'}`,
      'Desktop rail state saved.',
    );
  };

  const handleReset = () => {
    resetAppearance();
    void syncPref({ accent: 'forest', weekStartsOn: 'monday' });
    showToast(
      'info',
      'Appearance Reset',
      'Restored Light theme, Forest accent, and Monday week start.',
    );
  };

  return (
    <div className="space-y-5">
      {/* Primary Appearance Card — Matches Reference Layout */}
      <div className="q-card p-6 sm:p-7 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-neutral-950">Appearance</h2>
          <p className="text-sm text-neutral-500 mt-0.5">
            The theme and accent re-tint the whole workspace.
          </p>
        </div>

        {/* Theme */}
        <div>
          <span className="block text-xs font-medium text-neutral-500 mb-2.5">
            Theme
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleThemeSelect('light')}
              className={`rounded-full inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 text-sm font-medium transition-all ${
                settings.theme === 'light'
                  ? 'q-accent-choice-active font-semibold'
                  : 'bg-[#F3F4F3] border-2 border-transparent text-neutral-700 hover:bg-[#EAECEB]'
              }`}
            >
              <span
                className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors ${
                  settings.theme === 'light'
                    ? 'text-white'
                    : 'bg-white text-neutral-500'
                }`}
                style={
                  settings.theme === 'light'
                    ? { backgroundColor: 'var(--q-accent)' }
                    : undefined
                }
              >
                <Sun className="h-3.5 w-3.5" />
              </span>
              <span>Light</span>
            </button>

            <button
              type="button"
              onClick={() => handleThemeSelect('dark')}
              className={`rounded-full inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 text-sm font-medium transition-all ${
                settings.theme === 'dark'
                  ? 'q-accent-choice-active font-semibold'
                  : 'bg-[#F3F4F3] border-2 border-transparent text-neutral-700 hover:bg-[#EAECEB]'
              }`}
            >
              <span
                className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors ${
                  settings.theme === 'dark'
                    ? 'text-white'
                    : 'bg-white text-neutral-500'
                }`}
                style={
                  settings.theme === 'dark'
                    ? { backgroundColor: 'var(--q-accent)' }
                    : undefined
                }
              >
                <Moon className="h-3.5 w-3.5" />
              </span>
              <span>Dark</span>
            </button>
          </div>
        </div>

        {/* Accent */}
        <div>
          <span className="block text-xs font-medium text-neutral-500 mb-2.5">
            Accent
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {ACCENT_ORDER.map((accentId) => {
              const palette = ACCENT_PALETTES[accentId];
              const isSelected = settings.accent === accentId;
              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => handleAccentSelect(palette.id)}
                  aria-pressed={isSelected}
                  className={`rounded-full inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 text-sm font-medium transition-all ${
                    isSelected
                      ? 'q-accent-choice-active font-semibold'
                      : 'bg-[#F3F4F3] border-2 border-transparent text-neutral-700 hover:bg-[#EAECEB]'
                  }`}
                >
                  <span
                    className="h-7 w-7 rounded-full flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: palette.swatchHex }}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                  </span>
                  <span>{palette.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Week starts on */}
        <div>
          <span className="block text-xs font-medium text-neutral-500 mb-2.5">
            Week starts on
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {(['sunday', 'monday'] as const).map((day) => {
              const isSelected = settings.weekStartsOn === day;
              const label = day === 'sunday' ? 'Sunday' : 'Monday';
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleWeekStartSelect(day)}
                  aria-pressed={isSelected}
                  className={`rounded-full px-5 py-2 text-sm font-medium transition-all ${
                    isSelected
                      ? 'q-accent-choice-active font-semibold'
                      : 'bg-[#F3F4F3] border-2 border-transparent text-neutral-700 hover:bg-[#EAECEB]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Workspace Density & Rail Defaults */}
      <div className="q-card p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-neutral-950">
              Workspace Layout
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Customize table reading density and default desktop sidebar width
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset defaults</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 mb-2.5">
              <Rows3 className="h-3.5 w-3.5" />
              Table row density
            </span>
            <div className="flex flex-wrap gap-2.5">
              {(['comfortable', 'compact'] as const).map((density) => {
                const active = settings.tableDensity === density;
                return (
                  <button
                    key={density}
                    type="button"
                    onClick={() => handleDensitySelect(density)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? 'q-accent-choice-active font-semibold'
                        : 'bg-[#F3F4F3] border-2 border-transparent text-neutral-700 hover:bg-[#EAECEB]'
                    }`}
                  >
                    {density === 'comfortable' ? 'Comfortable' : 'Compact'}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 mb-2.5">
              {settings.sidebarDefault === 'collapsed' ? (
                <PanelLeftClose className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              )}
              Desktop sidebar default
            </span>
            <div className="flex flex-wrap gap-2.5">
              {(['expanded', 'collapsed'] as const).map((state) => {
                const active = settings.sidebarDefault === state;
                return (
                  <button
                    key={state}
                    type="button"
                    onClick={() => handleSidebarSelect(state)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? 'q-accent-choice-active font-semibold'
                        : 'bg-[#F3F4F3] border-2 border-transparent text-neutral-700 hover:bg-[#EAECEB]'
                    }`}
                  >
                    {state === 'expanded' ? 'Expanded' : 'Collapsed'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
