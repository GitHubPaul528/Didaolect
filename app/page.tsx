'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {filterSongs,selectSong,checkedPreferences} from '../lib/catalog.mjs';
import {ReadingHelp,Corrections} from './ReadingTools';
import songData from '../data/songs.json';

type Lang='粤语'|'闽南语';
type Token={id:string;text:string;phonetic:string;near:string};
type Singer='女'|'男'|'合';
type LyricLine={id:string;singer?:Singer;tokens:Token[]};
type Song={id:string;title:string;initial:string;artist:string;language:Lang;system:string;version:string;album:string;cover:string;year:number;source:string;url:string;note:string;editorial:{status:string;rulesVersion:string;reviewedAt:string|null;reviewer:string|null};lines:LyricLine[]};
const singerPrefixPattern=/^[（(](女|男|合)[）)]$/;
function normalizeLyricLine(line:LyricLine):LyricLine{
 if(line.singer)return line;
 const prefix=line.tokens.slice(0,3).map(token=>token.text).join('');
 const matched=prefix.match(singerPrefixPattern);
 return matched?{id:line.id,singer:matched[1] as Singer,tokens:line.tokens.slice(3)}:line;
}
const songs=songData as Song[];
export default function Home(){
 const detailRef=useRef<HTMLElement>(null);
 const [q,setQ]=useState('');const [lang,setLang]=useState<'全部'|Lang>('全部');const [artist,setArtist]=useState<string|null>(null);const [id,setId]=useState(songs[0].id);
 const rankedArtists=useMemo(()=>{const counts=new Map<string,number>();songs.filter(s=>lang==='全部'||s.language===lang).forEach(s=>counts.set(s.artist,(counts.get(s.artist)??0)+1));return [...counts].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'zh-CN'));},[lang]);
 const filtered=useMemo(()=>filterSongs(songs,{q,lang,artist}).sort((a,b)=>a.initial.localeCompare(b.initial)||a.title.localeCompare(b.title,'zh-CN')),[q,lang,artist]);
 const letters=useMemo(()=>[...new Set(filtered.map(s=>s.initial))],[filtered]);
 const selected=selectSong(filtered,id);
 const [prefs,setPrefs]=useState({scale:1,phonetic:true,near:true});const [prefError,setPrefError]=useState('');
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem('versetongue-reading-v1')||'{}');
 // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore user-selected reading settings after hydration.
 setPrefs(checkedPreferences(saved));}catch{setPrefError('阅读偏好读取失败，使用默认设置。')}},[]);
 const changePrefs=(next:typeof prefs)=>{setPrefs(next);try{localStorage.setItem('versetongue-reading-v1',JSON.stringify(next));setPrefError('')}catch{setPrefError('偏好未能保存，当前设置仅本次有效。')}};
 const [reading,setReading]=useState(false);
 useLayoutEffect(()=>{
  if(reading && window.matchMedia('(max-width: 900px)').matches){
   detailRef.current?.focus({preventScroll:true});
   detailRef.current?.scrollIntoView({block:'start'});
  }
 },[selected?.id,reading]);
 const chooseArtist=(name:string)=>{
  const next=artist===name?null:name;
  setArtist(next);
  if(next){
   const first=songs.filter(s=>(lang==='全部'||s.language===lang)&&s.artist===next).sort((a,b)=>a.initial.localeCompare(b.initial))[0];
   if(first)setId(first.id);
  }
 };
 return <main>
  <header className="topbar"><a className="brand" href="#library"><b>歌</b>VerseTongue</a><p>粤语 · 闽南语发音索引</p></header>
  <section className={`workspace ${reading?'isReading':'isBrowsing'}`} id="library">
   <aside className="catalog">
    <label>搜索歌名或歌手<input value={q} onChange={e=>setQ(e.target.value)} placeholder="例如：陈奕迅"/></label>
    <div className="filters">{(['全部','粤语','闽南语'] as const).map(x=><button className={lang===x?'active':''} onClick={()=>{setLang(x);setArtist(null);}} key={x}>{x}</button>)}</div>
<div className="artistTags" aria-label="按收录歌曲数排列的歌手">{rankedArtists.map((item,index)=><button className={artist===item.name?'active':''} onClick={()=>chooseArtist(item.name)} key={item.name}><b>{index+1}</b>{item.name}<small>{item.count}</small></button>)}</div>
    {!!letters.length&&<nav className="letterIndex" aria-label="按歌名首字母索引"><span>A–Z</span>{letters.map(letter=><a href={`#song-group-${letter}`} key={letter}>{letter}</a>)}</nav>}
    <div className="songList">{letters.map(letter=><section className="songGroup" id={`song-group-${letter}`} key={letter}><b className="songGroupLetter">{letter}</b>{filtered.filter(s=>s.initial===letter).map(s=><button className={`songCard ${selected?.id===s.id?'selected':''}`} onClick={()=>{setId(s.id);setReading(true);}} key={s.id}><span className="songTitleLine"><i>{s.language}</i><strong>{s.title}</strong></span><span>{s.artist} · {s.year}{s.album&&` · ${s.album}`}</span></button>)}</section>)}{!filtered.length&&<p>没有找到匹配歌曲。</p>}</div>
   </aside>
   <article className={`detail ${!prefs.phonetic?'hidePhonetic':''} ${!prefs.near?'hideNear':''}`} style={{'--reading-scale':prefs.scale} as React.CSSProperties} ref={detailRef} tabIndex={-1} aria-label={selected?`${selected.title}发音阅读`:'没有匹配歌曲'}><button className="backToCatalog" onClick={()=>{setReading(false);requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.songCard.selected')?.focus());}}>← 返回歌单</button>{selected?<><div className="detailHead"><div className="detailTitle"><span className="eyebrow">{selected.language} · {selected.system}</span><h2>{selected.title}</h2><p>{selected.artist} · {selected.year} · {selected.album}</p></div><img className="albumCover" src={selected.cover} alt={`${selected.artist}《${selected.album}》专辑封面`} onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src="/favicon.svg";}}/></div><div className="readingSettings"><label>字号<select value={prefs.scale} onChange={e=>changePrefs({...prefs,scale:Number(e.target.value)})}><option value={1}>标准</option><option value={1.15}>较大</option><option value={1.3}>最大</option></select></label><label><input type="checkbox" checked={prefs.phonetic} onChange={e=>changePrefs({...prefs,phonetic:e.target.checked})}/>注音</label><label><input type="checkbox" checked={prefs.near} onChange={e=>changePrefs({...prefs,near:e.target.checked})}/>近音</label></div>{prefError&&<p role="status">{prefError}</p>}<ReadingHelp song={selected}/>{selected.lines.map(normalizeLyricLine).map((line,n)=><section className="lyricBlock alignedBlock" key={line.id}>{line.singer&&<span className={`singerTag singer-${line.singer}`}>{line.singer}</span>}<small>{String(n+1).padStart(2,'0')}</small><div className="tokenLine">{line.tokens.map(token=><div className={`tokenCell ${!token.phonetic?'punctuation':''}`} key={token.id}><span className="tokenLyric">{token.text}</span><span className="tokenPhonetic">{token.phonetic || '\u00a0'}</span><span className="tokenNear">{token.near || '\u00a0'}</span></div>)}</div></section>)}<footer><a href={selected.url} target="_blank" rel="noreferrer">版本来源：{selected.source} ↗</a></footer><Corrections key={selected.id} song={selected}/></>:<p role="status">没有匹配歌曲，请调整搜索或筛选。</p>}</article>
  </section>
 </main>
}
