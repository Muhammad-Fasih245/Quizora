import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveAssetUrl } from '../api/client';

interface QuestionImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
}

export const QuestionImage: React.FC<QuestionImageProps> = ({
  src,
  alt,
  className = 'max-h-72 mx-auto rounded-lg object-contain',
}) => {
  const resolved = resolveAssetUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  if (!resolved) return null;

  if (failed) {
    return (
      <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
        <ImageOff className="h-4 w-4 text-slate-400 shrink-0" />
        <span>Reference image could not be loaded.</span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
