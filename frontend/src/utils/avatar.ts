import { AvatarColor } from '../types';

export interface AvatarSwatch {
  id: AvatarColor;
  label: string;
  swatchClass: string;
  solidClass: string;
  pastelClass: string;
  softClass: string;
  ringClass: string;
}

export const AVATAR_SWATCHES: AvatarSwatch[] = [
  {
    id: 'amber',
    label: 'Peach',
    swatchClass: 'bg-[#E99A73]',
    solidClass: 'bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-amber-500/25',
    pastelClass: 'bg-[#F5CEB8] text-[#4B2410]',
    softClass: 'bg-amber-100 text-amber-800 border-amber-200',
    ringClass: 'ring-[#E99A73]',
  },
  {
    id: 'emerald',
    label: 'Sage',
    swatchClass: 'bg-emerald-600',
    solidClass: 'bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-emerald-500/25',
    pastelClass: 'bg-[#C8EBD2] text-[#14532D]',
    softClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    ringClass: 'ring-emerald-500',
  },
  {
    id: 'indigo',
    label: 'Ocean',
    swatchClass: 'bg-indigo-600',
    solidClass: 'bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-indigo-500/25',
    pastelClass: 'bg-[#D6E4FA] text-[#1E3A8A]',
    softClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    ringClass: 'ring-indigo-500',
  },
  {
    id: 'violet',
    label: 'Lavender',
    swatchClass: 'bg-violet-600',
    solidClass: 'bg-gradient-to-br from-violet-500 to-purple-700 text-white shadow-violet-500/25',
    pastelClass: 'bg-[#E5D5F8] text-[#4C1D95]',
    softClass: 'bg-violet-100 text-violet-700 border-violet-200',
    ringClass: 'ring-violet-500',
  },
  {
    id: 'rose',
    label: 'Blush',
    swatchClass: 'bg-rose-500',
    solidClass: 'bg-gradient-to-br from-rose-500 to-pink-700 text-white shadow-rose-500/25',
    pastelClass: 'bg-[#FAD1D4] text-[#881337]',
    softClass: 'bg-rose-100 text-rose-700 border-rose-200',
    ringClass: 'ring-rose-500',
  },
];

export function getAvatarSwatch(color?: string | null): AvatarSwatch {
  return (
    AVATAR_SWATCHES.find((s) => s.id === color) ??
    AVATAR_SWATCHES.find((s) => s.id === 'amber') ??
    AVATAR_SWATCHES[0]
  );
}

export function getSoftAvatarClass(color?: string | null): string {
  // Default warm peach pastel matching clean Fernly header badge when indigo default is untouched
  if (!color || color === 'indigo') {
    return 'bg-[#F5CEB8] text-[#4B2410]';
  }
  return getAvatarSwatch(color).pastelClass;
}

const DETERMINISTIC_AVATAR_GRADIENTS = [
  'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-blue-500/20',
  'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/20',
  'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-violet-500/20',
  'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/20',
  'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-rose-500/20',
  'bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-cyan-500/20',
] as const;

export function getUserTableAvatarClass(
  userId: string,
  role: string,
  avatarColor?: string | null,
): string {
  if (avatarColor && avatarColor !== 'indigo') {
    return getAvatarSwatch(avatarColor).solidClass;
  }
  if (role === 'ADMIN') {
    return 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/20';
  }
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return DETERMINISTIC_AVATAR_GRADIENTS[
    hash % DETERMINISTIC_AVATAR_GRADIENTS.length
  ];
}

export function getUserInitials(name?: string | null): string {
  const parts = (name ?? '')
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) ?? 'U').toUpperCase();
}
