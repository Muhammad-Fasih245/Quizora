import React from 'react';
import {
  BookOpen,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Network,
  ShieldCheck,
} from 'lucide-react';
import { resolveAssetUrl } from '../api/client';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  GitBranch,
  Database,
  Cpu,
  Network,
  Layers,
  Code: Code2,
  Code2,
  Shield: ShieldCheck,
  ShieldCheck,
  BookOpen,
};

export function isIconUrl(icon?: string | null): boolean {
  if (!icon) return false;
  return (
    /^https?:\/\//i.test(icon) ||
    icon.startsWith('/') ||
    /^data:image\//i.test(icon)
  );
}

export const CategoryIcon: React.FC<{
  icon?: string;
  className?: string;
}> = ({ icon = 'BookOpen', className = 'h-5 w-5' }) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  if (isIconUrl(icon) && !imgFailed) {
    return (
      <img
        src={resolveAssetUrl(icon) ?? icon}
        alt="Category icon"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} object-contain rounded`}
      />
    );
  }
  const Component = ICON_MAP[icon] ?? BookOpen;
  return <Component className={className} />;
};
