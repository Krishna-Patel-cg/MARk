import { useState } from 'react';
import { Package } from 'lucide-react';
import type { PartCategory } from '../types';

interface PartImageProps {
  src?: string;
  alt: string;
  category: PartCategory;
  className?: string;
  imgClassName?: string;
}

export function PartImage({ src, alt, category, className = '', imgClassName = '' }: PartImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-[#231A16] via-[#1A1412] to-[#120D0B] text-[#FB923C]/80 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-6 h-6 stroke-[1.5]" />
        <span className="mt-1.5 text-[11px] font-mono tracking-tight text-[#C7B8AC]/80">
          {category}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#16110F] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
