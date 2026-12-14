'use client';
import Image from 'next/image';
import { AlbumHeader } from './AlbumHeader';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { artistNames, filterSongs, selectSong, checkedPreferences } from '../lib/catalog.mjs';
import type { CatalogIndexEntry, Lang, LyricLine, PublicSong, Singer } from './catalog-data/types';
import { ReadingHelp, Corrections } from './ReadingTools';

const singerPrefixPattern = /^[（(](女|男|合)[）)]$/;

function normalizeLyricLine(line: LyricLine): LyricLine {
  if (line.singer) return line;
  const prefix = line.tokens.slice(0, 3).map(token => token.text).join('');
  const matched = prefix.match(singerPrefixPattern);
  return matched ? { id: line.id, singer: matched[1] as Singer, tokens: line.tokens.slice(3) } : line;
}

export default function Home() {
  const detailRef = useRef<HTMLElement>(null);
  const songCacheRef = useRef<Map<string, PublicSong>>(new Map());

  const [songs, setSongs] = useState<CatalogIndexEntry[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [q, setQ] = useState('');
  const [lang, setLang] = useState<'全部' | Lang>('全部');
  const [artist, setArtist] = useState<string | null>(null);
  const [id, setId] = useState<string>('');
  const [selectedSong, setSelectedSong] = useState<PublicSong | null>(null);
  const [songError, setSongError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/catalog/index.json')
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<CatalogIndexEntry[]>;
      })
      .then(list => {
        if (cancelled) return;
        setSongs(list);
        setId(prev => prev || list[0]?.id || '');
        setCatalogStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setCatalogStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const rankedArtists = useMemo(() => {
    const counts = new Map<string, number>();
    songs
      .filter(s => lang === '全部' || s.language === lang)
      .forEach(song => {
        for (const name of artistNames(song.artist)) {
          counts.set(name, (counts.get(name) ?? 0) + 1);
        }
      });
    return [...counts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'));
  }, [songs, lang]);

  const filtered = useMemo(
    () =>
      filterSongs(songs, { q, lang, artist }).sort(
        (a, b) => a.initial.localeCompare(b.initial) || a.title.localeCompare(b.title, 'zh-CN'),
      ),
    [songs, q, lang, artist],
  );

  const letters = useMemo(() => [...new Set(filtered.map(s => s.initial))], [filtered]);
  const selectedEntry = selectSong(filtered, id);
  const selectedId = selectedEntry?.id ?? null;

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    const cached = songCacheRef.current.get(selectedId);
    if (cached) {
      setSelectedSong(cached);
      setSongError('');
      return;
    }

    let cancelled = false;
    setSongError('');
    fetch(`/catalog/songs/${encodeURIComponent(selectedId)}.json`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<PublicSong>;
      })
      .then(song => {
        if (cancelled) return;
        songCacheRef.current.set(song.id, song);
        setSelectedSong(song);
      })
      .catch(() => {
        if (!cancelled) {
          setSelectedSong(null);
          setSongError('歌曲数据加载失败，请刷新页面重试。');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const activeSong = selectedId && selectedSong?.id === selectedId ? selectedSong : null;

  const [prefs, setPrefs] = useState({ scale: 1, phonetic: true, near: true });
  const [prefError, setPrefError] = useState('');
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('versetongue-reading-v1') || '{}');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore user-selected reading settings after hydration.
      setPrefs(checkedPreferences(saved));
    } catch {
      setPrefError('阅读偏好读取失败，使用默认设置。');
    }
  }, []);

  const changePrefs = (next: typeof prefs) => {
    setPrefs(next);
    try {
      localStorage.setItem('versetongue-reading-v1', JSON.stringify(next));
      setPrefError('');
    } catch {
      setPrefError('偏好未能保存，当前设置仅本次有效。');
    }
  };

  const [reading, setReading] = useState(false);
  useLayoutEffect(() => {
    if (reading && window.matchMedia('(max-width: 900px)').matches) {
      detailRef.current?.focus({ preventScroll: true });
      detailRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [selectedId, reading]);

  const chooseArtist = (name: string) => {
    const next = artist === name ? null : name;
    setArtist(next);
    if (next) {
      const first = filterSongs(songs, { lang, q, artist: next })
        .sort((a, b) => a.initial.localeCompare(b.initial))[0];
      if (first) setId(first.id);
    }
  };

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#library">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M4 17v6m8-13v20m8-26v32m8-24v16m8-11v6" />
          </svg>
          地道 <span>Didaolect</span>
        </a>
        <p>粤语与闽南语歌曲发音索引</p>
      </header>
      <section className={`workspace ${reading ? 'isReading' : 'isBrowsing'}`} id="library">
        <aside className="catalog" aria-label="歌曲目录">
          <div className="catalogHeading">
            <h1>曲库</h1>
            {catalogStatus === 'ready' && <span role="status">{filtered.length} 首歌曲</span>}
          </div>
          <label className="searchBox">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
            </svg>
            <input type="search" value={q} onChange={e => setQ(e.target.value)}
              aria-label="搜索歌名或歌手" placeholder="搜索歌名或歌手" />
          </label>
          <div className="filters" role="group" aria-label="语言">
            {(['全部', '粤语', '闽南语'] as const).map(x => (
              <button
                aria-pressed={lang === x}
                className={lang === x ? 'active' : ''}
                onClick={() => {
                  setLang(x);
                  setArtist(null);
                }}
                key={x}
              >
                {x}
              </button>
            ))}
          </div>
          <div className="artistTags" role="group" aria-label="按收录歌曲数排列的歌手">
            {rankedArtists.map(item => (
              <button
                aria-pressed={artist === item.name}
                className={artist === item.name ? 'active' : ''}
                onClick={() => chooseArtist(item.name)}
                key={item.name}
              >
                {item.name}
                {item.count > 1 && <small>{item.count}</small>}
              </button>
            ))}
          </div>
          {!!letters.length && (
            <nav className="letterIndex" aria-label="按歌名首字母索引">
              <span>首字母</span>
              {letters.map(letter => (
                <a href={`#song-group-${letter}`} key={letter}>
                  {letter}
                </a>
              ))}
            </nav>
          )}
          <div className="songList">
            {catalogStatus === 'loading' && <p role="status">正在加载曲库…</p>}
            {catalogStatus === 'error' && <p role="status">曲库加载失败，请刷新重试。</p>}
            {catalogStatus === 'ready' &&
              letters.map(letter => (
                <section className="songGroup" id={`song-group-${letter}`} key={letter}>
                  <b className="songGroupLetter">{letter}</b>
                  {filtered
                    .filter(s => s.initial === letter)
                    .map(s => (
                      <button
                        aria-current={selectedId === s.id ? 'true' : undefined}
                        className={`songCard ${selectedId === s.id ? 'selected' : ''}`}
                        onClick={() => {
                          setId(s.id);
                          setReading(true);
                        }}
                        key={s.id}
                      >
                        <Image src={s.cover} width={44} height={44} unoptimized alt="" />
                        <span className="songInfo">
                          <strong>{s.title}</strong>
                          <span title={s.album}>{s.artist} · {s.year}</span>
                        </span>
                        <span className="language">{s.language}</span>
                      </button>
                    ))}
                </section>
              ))}
            {catalogStatus === 'ready' && !filtered.length && <p>没有找到匹配歌曲。</p>}
          </div>
        </aside>
        <article
          className={`detail ${!prefs.phonetic ? 'hidePhonetic' : ''} ${!prefs.near ? 'hideNear' : ''}`}
          style={{ '--reading-scale': prefs.scale } as React.CSSProperties}
          ref={detailRef}
          tabIndex={-1}
          aria-label={selectedEntry ? `${selectedEntry.title}发音阅读` : '没有匹配歌曲'}
        >
          <button
            className="backToCatalog"
            onClick={() => {
              setReading(false);
              requestAnimationFrame(() =>
                document.querySelector<HTMLButtonElement>('.songCard.selected')?.focus(),
              );
            }}
          >
            ← 返回歌单
          </button>
          {catalogStatus === 'loading' ? (
            <p role="status">正在加载歌曲内容…</p>
          ) : selectedEntry ? (
            <>
              <AlbumHeader key={selectedEntry.cover} song={selectedEntry} />
              <div className="toolbar">
                <div className="readingSettings">
                  <label>
                    字号
                    <select
                      value={prefs.scale}
                      onChange={e => changePrefs({ ...prefs, scale: Number(e.target.value) })}
                    >
                      <option value={1}>标准</option>
                      <option value={1.15}>较大</option>
                      <option value={1.3}>最大</option>
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={prefs.phonetic}
                      onChange={e => changePrefs({ ...prefs, phonetic: e.target.checked })}
                    />
                    标准注音
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={prefs.near}
                      onChange={e => changePrefs({ ...prefs, near: e.target.checked })}
                    />
                    普通话近音
                  </label>
                </div>
                {activeSong && <ReadingHelp song={activeSong} />}
              </div>
              {prefError && <p role="status">{prefError}</p>}
              {songError && <p role="status">{songError}</p>}
              {activeSong ? (
                <>
                  {activeSong.lines.map(normalizeLyricLine).map((line, n) => (
                    <section className="lyricBlock alignedBlock" key={line.id}>
                      {line.singer && <span className={`singerTag singer-${line.singer}`}>{line.singer}</span>}
                      <small>{String(n + 1).padStart(2, '0')}</small>
                      <div className="tokenLine">
                        {line.tokens.map(token => (
                          <div className={`tokenCell ${!token.phonetic ? 'punctuation' : ''}`} key={token.id}>
                            <span className="tokenLyric">{token.text}</span>
                            <span className="tokenPhonetic">{token.phonetic || '\u00a0'}</span>
                            <span className="tokenNear">{token.near || '\u00a0'}</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                  <footer>
                    <a href={activeSong.url} target="_blank" rel="noreferrer">
                      版本来源：{activeSong.source} ↗
                    </a>
                  </footer>
                  {activeSong.lines.length > 0 && activeSong.lines[0].tokens.length > 0 && (
                    <Corrections key={activeSong.id} song={activeSong} />
                  )}
                </>
              ) : (
                !songError && <p role="status">正在加载《{selectedEntry.title}》逐字注音…</p>
              )}
            </>
          ) : (
            <p role="status">没有匹配歌曲，请调整搜索或筛选。</p>
          )}
        </article>
      </section>
    </main>
  );
}
