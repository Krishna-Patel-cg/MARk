import { useState } from 'react';
import { getUserInitials } from '../utils/auth';

interface AvatarCircleProps {
  src?: string;
  name: string;
  sizeClass?: string;
  showInitialsBadge?: boolean;
  ringClass?: string;
  textSizeClass?: string;
}

export function AvatarCircle({
  src,
  name,
  sizeClass = 'h-10 w-10',
  showInitialsBadge = false,
  ringClass = 'border border-[#FB923C]/40',
  textSizeClass = 'text-xs',
}: AvatarCircleProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const initials = getUserInitials(name);
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <span className={`relative inline-flex shrink-0 ${sizeClass}`}>
      <span
        className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#F97316]/30 via-[#1A1412] to-[#2DD4BF]/25 ${ringClass}`}
      >
        {showImage ? (
          <img
            src={src}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(src ?? null)}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <span className={`font-mono font-bold tracking-tight text-[#FFF7ED] ${textSizeClass}`}>
            {initials}
          </span>
        )}
      </span>

      {showInitialsBadge && showImage && (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#0B0908] bg-[#2DD4BF] px-1 font-mono text-[9px] font-extrabold leading-none text-[#0B0908]"
        >
          {initials}
        </span>
      )}
    </span>
  );
}

export function readAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image file.'));
        return;
      }
      // Resize to a compact square thumbnail so localStorage quota stays healthy
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
