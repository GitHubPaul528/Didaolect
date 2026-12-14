import { useEffect, useRef, useState } from 'react';
import { normalizeSearch } from '../lib/catalog.mjs';

type Props = {
  artists: { name: string; count: number }[];
  value: string | null;
  onChange: (name: string | null) => void;
};

export function ArtistFilter({ artists, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const term = normalizeSearch(query);
  const matches = artists.filter(({ name }) => normalizeSearch(name).includes(term));

  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function choose(name: string | null) {
    onChange(name);
    close();
  }

  return (
    <div className="artistFilter"
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          close();
        }
      }}
    >
      <button ref={trigger} className="artistTrigger" aria-expanded={open}
        aria-label={value ? `歌手：${value}` : `全部歌手，共 ${artists.length} 位`}
        data-selected={!!value}
        onClick={() => { setQuery(''); setOpen(!open); }}>
        <span>{value || '全部歌手'}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {open && (
        <div ref={panel} className="artistPanel" role="group" aria-label="歌手筛选">
          <input autoFocus type="search" aria-label="查找歌手" placeholder={`查找歌手（${artists.length} 位）`}
            value={query} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'Enter' && matches.length === 1) choose(matches[0].name);
              if (event.key === 'ArrowDown') panel.current?.querySelector('button')?.focus();
            }} />
          <div className="artistOptions" key={term}>
            {!term && <button aria-pressed={!value} onClick={() => choose(null)}>全部歌手</button>}
            {matches.map(({ name, count }) => (
              <button key={name} aria-pressed={value === name} onClick={() => choose(name)}>
                {name}<small>{count} 首</small>
              </button>
            ))}
            {!!term && !matches.length && <p role="status">未找到歌手</p>}
          </div>
        </div>
      )}
    </div>
  );
}
