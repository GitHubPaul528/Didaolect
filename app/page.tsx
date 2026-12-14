'use client';
import { ArtistFilter } from './ArtistFilter';
import Image from 'next/image';
import { AlbumHeader } from './AlbumHeader';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { artistNames, filterSongs, selectSong, checkedPreferences } from '../lib/catalog.mjs';
import type { CatalogIndexEntry, Lang, LyricLine, PublicSong, Singer } from './catalog-data/types';
import { ReadingHelp } from './ReadingTools';

const singerPrefixPattern = /^[（(](女|男|合)[）)]$/;

function normalizeLyricLine(line: LyricLine): LyricLine {
  if (line.singer) return line;
  const prefix = line.tokens.slice(0, 3).map(token => token.text).join('');
  const matched = prefix.match(singerPrefixPattern);
  return matched ? { id: line.id, singer: matched[1] as Singer, tokens: line.tokens.slice(3) } : line;
}

function compareSongs(a: CatalogIndexEntry, b: CatalogIndexEntry) {
  return a.initial.localeCompare(b.initial) || a.title.localeCompare(b.title, 'zh-CN');
}

function SoundWave() {
  const heights = [4, 7, 5, 11, 9, 6, 16, 23, 12, 8, 19, 36, 22, 14, 8, 16, 10, 6, 12, 24, 42, 62, 37, 19, 29, 16, 9, 6, 11, 18, 32, 20, 13, 7, 4];
  return (
    <svg className="soundWave" viewBox="0 0 280 68" aria-hidden="true">
      {heights.map((height, i) => (
        <path key={i} d={`M${4 + 8 * i} ${34 - height / 2}v${height}`} opacity={0.16 + i / 48} />
      ))}
    </svg>
  );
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
    () => filterSongs(songs, { q, lang, artist }).sort(compareSongs),
    [songs, q, lang, artist],
  );

  const groups = useMemo(() => {
    const byInitial = new Map<string, CatalogIndexEntry[]>();
    for (const song of filtered) {
      const group = byInitial.get(song.initial);
      if (group) group.push(song);
      else byInitial.set(song.initial, [song]);
    }
    return [...byInitial];
  }, [filtered]);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const filtering = !!q || lang !== '全部' || !!artist;

  useLayoutEffect(() => {
    listRef.current?.scrollTo(0, 0);
  }, [filtered]);

  function resetFilters() {
    setQ('');
    setLang('全部');
    setArtist(null);
    searchRef.current?.focus();
  }

  function jumpTo(initial: string) {
    const group = document.getElementById(`song-group-${initial}`);
    const list = listRef.current;
    if (!group || !list) return;
    list.scrollTop += group.getBoundingClientRect().top - list.getBoundingClientRect().top - 4;
    group.querySelector('button')?.focus({ preventScroll: true });
  }

  const [reading, setReading] = useState(false);
  const selectedEntry = reading ? selectSong(filtered, id) : null;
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

  const homeScroll = useRef(0);
  const returnTo = useRef<string | null>(null);

  useEffect(() => {
    function navigate() {
      setReading(Boolean(window.history.state?.didaolectReader));
    }
    window.addEventListener('popstate', navigate);
    return () => window.removeEventListener('popstate', navigate);
  }, []);

  function openSong(songId: string) {
    if (!reading) {
      homeScroll.current = window.scrollY;
      window.history.pushState({ didaolectReader: true }, '', location.href);
    }
    returnTo.current = songId;
    setId(songId);
    setReading(true);
    window.scrollTo(0, 0);
  }

  function goHome() {
    if (window.history.state?.didaolectReader) window.history.back();
    else setReading(false);
  }

  useLayoutEffect(() => {
    if (reading) {
      detailRef.current?.focus({ preventScroll: true });
      listRef.current?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
      window.scrollTo(0, 0);
    } else if (returnTo.current) {
      window.scrollTo(0, homeScroll.current);
      const last = document.getElementById('cover-' + returnTo.current);
      (last ?? searchRef.current)?.focus({ preventScroll: true });
    }
  }, [reading]);

  const chooseArtist = (name: string | null) => {
    setArtist(name);
    if (name) {
      const first = filterSongs(songs, { lang, q, artist: name }).sort(compareSongs)[0];
      if (first) setId(first.id);
    }
  };

  return (
    <main>
      <header className="topbar">
        <button className="brand" aria-label="地道 Didaolect 首页" onClick={() => {
          if (reading) goHome();
          else {
            resetFilters();
            window.scrollTo(0, 0);
          }
        }}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M4 17v6m8-13v20m8-26v32m8-24v16m8-11v6" />
          </svg>
          地道 <span>Didaolect</span>
        </button>
        {reading ? <button className="homeLink" onClick={goHome}>返回首页</button> : <p>粤语与闽南语歌曲发音索引</p>}
      </header>
      <section className={reading ? "workspace isReading" : "shelf"} id="library">
        <aside className={reading ? "catalog" : "collection"} aria-label="歌曲目录">
          <div className="catalogHeading">
            <h1>曲库</h1>
            {catalogStatus === 'ready' && <span role="status">{filtered.length} 首</span>}
            {filtering && <button onClick={resetFilters}>重置筛选</button>}
          </div>
          <div className="searchStrip">
            {!reading && <SoundWave />}
            <label className="searchBox">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
              </svg>
              <input ref={searchRef} type="search" value={q} onChange={e => setQ(e.target.value)}
                aria-label="搜索歌名或歌手" placeholder="搜索歌名或歌手" />
            </label>
            {!reading && <SoundWave />}
          </div>
          <div className="filterRow">
            <div className="filters" role="group" aria-label="语言">
              {(['全部', '粤语', '闽南语'] as const).map(x => (
                <button
                  aria-pressed={lang === x}
                  className={lang === x ? 'active' : ''}
                  onClick={() => {
                    if (x === lang) return;
                    setLang(x);
                    setArtist(null);
                  }}
                  key={x}
                >
                  {x}
                </button>
              ))}
            </div>
            <ArtistFilter artists={rankedArtists} value={artist} onChange={chooseArtist} />
          </div>
          {reading && groups.length > 1 && (
            <nav className="letterIndex" aria-label="按歌名首字母索引">
              {groups.map(([letter]) => (
                <button onClick={() => jumpTo(letter)} key={letter} aria-label={`跳到 ${letter}`}>
                  {letter}
                </button>
              ))}
            </nav>
          )}
          <div className={reading ? "songList" : "coverGrid"} ref={listRef}>
            {catalogStatus === 'loading' && <p role="status">正在加载曲库…</p>}
            {catalogStatus === 'error' && <p role="status">曲库加载失败，请刷新重试。</p>}
            {catalogStatus === 'ready' &&
              reading && groups.map(([letter, entries]) => (
                <section className="songGroup" id={`song-group-${letter}`} key={letter}>
                  <b className="songGroupLetter">{letter}</b>
                  {entries.map(s => (
                    <button
                      aria-current={selectedId === s.id ? 'true' : undefined}
                      className={`songCard ${selectedId === s.id ? 'selected' : ''}`}
                      onClick={() => { setId(s.id); window.scrollTo(0, 0); }}
                      key={s.id}
                    >
                      <Image src={s.cover} width={44} height={44} unoptimized alt="" />
                      <span className="songInfo">
                        <strong>{s.title}</strong>
                        <span title={s.album}>{s.artist} · {s.year}</span>
                      </span>
                      {lang === '全部' && <span className="language">{s.language}</span>}
                    </button>
                  ))}
                </section>
              ))}
            {!reading && filtered.map((song, index) => (
              <button key={song.id} id={'cover-' + song.id} className="coverItem" onClick={() => openSong(song.id)}>
                <Image src={song.cover} width={240} height={240} loading={index < 6 ? 'eager' : 'lazy'} unoptimized alt="" />
                <strong>{song.title}</strong>
                <span>{song.artist}</span>
              </button>
            ))}
            {catalogStatus === 'ready' && !filtered.length && <p>{songs.length ? '没有找到匹配歌曲' : '曲库暂无歌曲'}</p>}
          </div>
        </aside>
        {reading && <article
          className={`detail ${!prefs.phonetic ? 'hidePhonetic' : ''} ${!prefs.near ? 'hideNear' : ''}`}
          style={{ '--reading-scale': prefs.scale } as React.CSSProperties}
          ref={detailRef}
          tabIndex={-1}
          aria-label={selectedEntry ? `${selectedEntry.title}发音阅读` : '没有匹配歌曲'}
        >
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
                {activeSong && <ReadingHelp key={activeSong.id} song={activeSong} />}
              </div>
              {prefError && <p role="status">{prefError}</p>}
              {songError && <p role="status">{songError}</p>}
              {activeSong ? (
                activeSong.lines.map(normalizeLyricLine).map((line, n) => (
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
                ))
              ) : (
                !songError && <p role="status">正在加载《{selectedEntry.title}》逐字注音…</p>
              )}
            </>
          ) : (
            <p role="status">没有匹配歌曲，请调整搜索或筛选。</p>
          )}
        </article>}
      </section>
    </main>
  );
}
