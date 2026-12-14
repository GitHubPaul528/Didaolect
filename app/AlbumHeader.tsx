import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import type { CatalogIndexEntry } from './catalog-data/types';

// Group similar pixels, favoring color over black borders or white lettering.
function coverTone(image: HTMLImageElement) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 24;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, 24, 24);
    const pixels = ctx.getImageData(0, 0, 24, 24).data;
    const bins = new Map<number, { score: number; r: number; g: number; b: number }>();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const high = Math.max(r, g, b), low = Math.min(r, g, b);
      if (high < 32 || low > 235) continue;
      const key = (r >> 6) * 16 + (g >> 6) * 4 + (b >> 6);
      const bin = bins.get(key) ?? { score: 0, r: 0, g: 0, b: 0 };
      const weight = 1 + (high - low) / 12;
      bin.score += weight;
      bin.r += r * weight;
      bin.g += g * weight;
      bin.b += b * weight;
      bins.set(key, bin);
    }
    const top = [...bins.values()].sort((a, b) => b.score - a.score)[0];
    if (!top) return;
    const rgb = [top.r, top.g, top.b].map(value => Math.round(value / top.score));
    return `rgb(${rgb.join(' ')})`;
  } catch {
    // Canvas readback may be unavailable under browser privacy settings.
    return;
  }
}

export function AlbumHeader({ song }: { song: CatalogIndexEntry }) {
  const [tone, setTone] = useState<string>();
  const [failed, setFailed] = useState(false);
  return (
    <header className="detailHead" style={{ '--cover-tone': tone } as CSSProperties}>
      <Image
        width={168}
        height={168}
        unoptimized
        loading="eager"
        className="albumCover"
        src={failed ? '/favicon.svg' : song.cover}
        alt={failed ? '' : `${song.artist}《${song.album}》专辑封面`}
        onLoad={event => {
          if (!failed) setTone(coverTone(event.currentTarget));
        }}
        onError={() => setFailed(true)}
      />
      <div className="detailTitle">
        <h2>{song.title}</h2>
        <p className="artistName">{song.artist}</p>
        <p className="albumMeta">{song.album && `${song.album} · `}{song.year}</p>
        <div className="notation">
          <span>{song.language}</span>
          <span>{song.system}</span>
        </div>
      </div>
    </header>
  );
}
