import React, { useState } from 'react';
import { Utensils } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function ResilientImage({ src, alt, className = '', fallbackTitle }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EFF2EC] to-[#DCE4D7] dark:from-[#162219] dark:to-[#1F2E23] text-[#4B574E] dark:text-[#B7C4BA] p-4 text-center ${className}`}
      >
        <Utensils className="w-7 h-7 opacity-60 mb-2" />
        {fallbackTitle && (
          <span className="text-xs font-medium line-clamp-2 max-w-[180px]">{fallbackTitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
