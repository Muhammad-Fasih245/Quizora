import React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bell,
  KeyRound,
  Palette,
  SlidersHorizontal,
  User as UserIcon,
} from 'lucide-react';
import { AppearanceWorkspaceTab } from '../components/settings/AppearanceWorkspaceTab';
import { NotificationsPreferencesTab } from '../components/settings/NotificationsPreferencesTab';
import { PublicProfileTab } from '../components/settings/PublicProfileTab';
import { RolePreferencesTab } from '../components/settings/RolePreferencesTab';
import { SecurityActivityTab } from '../components/settings/SecurityActivityTab';
import { useAuth } from '../context/AuthContext';

type SettingsTabId =
  | 'profile'
  | 'notifications'
  | 'appearance'
  | 'security'
  | 'preferences';

const VALID_TABS: SettingsTabId[] = [
  'profile',
  'notifications',
  'appearance',
  'security',
  'preferences',
];

export const AccountSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramTab = searchParams.get('tab') as SettingsTabId | null;
  const activeTab: SettingsTabId =
    paramTab && VALID_TABS.includes(paramTab) ? paramTab : 'profile';

  if (!user) return null;

  const handleSelectTab = (tab: SettingsTabId) => {
    setSearchParams({ tab }, { replace: true });
  };

  const rolePrefsLabel =
    user.role === 'STUDENT'
      ? 'Exam Defaults'
      : user.role === 'INSTRUCTOR'
        ? 'Quiz Defaults'
        : 'Governance';

  const tabs: Array<{
    id: SettingsTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'security', label: 'Security', icon: KeyRound },
    { id: 'preferences', label: rolePrefsLabel, icon: SlidersHorizontal },
  ];

  return (
    <div className="max-w-5xl space-y-6">
      {/* Clean Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
          Settings
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Your profile, notifications and how Quizora looks.
        </p>
      </div>

      {/* Calm Two-Column Settings Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[225px_1fr] gap-6 items-start">
        <aside
          role="tablist"
          aria-label="Settings sections"
          className="q-card p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.id)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'q-accent-pill text-white font-semibold'
                    : 'text-neutral-600 hover:bg-black/[0.04] hover:text-neutral-950'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        <section className="min-w-0">
          {activeTab === 'profile' && <PublicProfileTab />}
          {activeTab === 'notifications' && <NotificationsPreferencesTab />}
          {activeTab === 'appearance' && <AppearanceWorkspaceTab />}
          {activeTab === 'security' && <SecurityActivityTab />}
          {activeTab === 'preferences' && <RolePreferencesTab />}
        </section>
      </div>
    </div>
  );
};
