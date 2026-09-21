'use client';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import songData from '../data/songs.json';

type Lang='粤语'|'闽南语';
type Token={text:string;phonetic:string;near:string};
type Singer='女'|'男'|'合';
type LyricLine={singer?:Singer;tokens:Token[]};
type Song={id:string;title:string;initial:string;artist:string;language:Lang;system:string;version:string;album:string;cover:string;year:number;source:string;url:string;note:string;lines:LyricLine[]};
const singerPrefixPattern=/^[（(](女|男|合)[）)]$/;
function normalizeLyricLine(line:LyricLine):LyricLine{
 if(line.singer)return line;
 const prefix=line.tokens.slice(0,3).map(token=>token.text).join('');
 const matched=prefix.match(singerPrefixPattern);
 return matched?{singer:matched[1] as Singer,tokens:line.tokens.slice(3)}:line;
}
const songs=songData as Song[];
export default function Home(){
 const detailRef=useRef<HTMLElement>(null);
 const [q,setQ]=useState('');const [lang,setLang]=useState<'全部'|Lang>('全部');const [artist,setArtist]=useState<string|null>(null);const [id,setId]=useState(songs[0].id);
 const rankedArtists=useMemo(()=>{const counts=new Map<string,number>();songs.filter(s=>lang==='全部'||s.language===lang).forEach(s=>counts.set(s.artist,(counts.get(s.artist)??0)+1));return [...counts].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'zh-CN'));},[lang]);
 const filtered=useMemo(()=>songs.filter(s=>(lang==='全部'||s.language===lang)&&(!artist||s.artist===artist)&&(!q.trim()||`${s.title}${s.artist}`.toLowerCase().includes(q.trim().toLowerCase()))).sort((a,b)=>a.initial.localeCompare(b.initial)||a.title.localeCompare(b.title,'zh-CN')),[q,lang,artist]);
 const letters=useMemo(()=>[...new Set(filtered.map(s=>s.initial))],[filtered]);
 const selected=songs.find(s=>s.id===id)??filtered[0]??songs[0];
 useLayoutEffect(()=>{
  const detail=detailRef.current;
  if(!detail)return;
  const fitLyrics=()=>{
   detail.style.setProperty('--lyric-scale','1');
   const blocks=[...detail.querySelectorAll<HTMLElement>('.alignedBlock')];
   const scale=blocks.reduce((smallest,block)=>{
    const line=block.querySelector<HTMLElement>('.tokenLine');
    if(!line)return smallest;
    const style=getComputedStyle(block);
    const available=block.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    return Math.min(smallest,available/line.scrollWidth);
   },1);
   detail.style.setProperty('--lyric-scale',String(Math.min(1,scale*.985)));
  };
  fitLyrics();
  let lastWidth=detail.clientWidth;
  const observer=new ResizeObserver(([entry])=>{
   const width=entry.contentRect.width;
   if(Math.abs(width-lastWidth)<.5)return;
   lastWidth=width;
   fitLyrics();
  });
  observer.observe(detail);
  return()=>observer.disconnect();
 },[selected.id]);
 const chooseArtist=(name:string)=>{
  const next=artist===name?null:name;
  setArtist(next);
  if(next){
   const first=songs.filter(s=>(lang==='全部'||s.language===lang)&&s.artist===next).sort((a,b)=>a.initial.localeCompare(b.initial))[0];
   if(first)setId(first.id);
  }
 };
 return <main>
  <header className="topbar"><a className="brand" href="#library"><b>歌</b>方言歌册</a><p>粤语 · 闽南语发音索引</p></header>
  <section className="workspace" id="library">
   <aside className="catalog">
    <label>搜索歌名或歌手<input value={q} onChange={e=>setQ(e.target.value)} placeholder="例如：陈奕迅"/></label>
    <div className="filters">{(['全部','粤语','闽南语'] as const).map(x=><button className={lang===x?'active':''} onClick={()=>{setLang(x);setArtist(null);}} key={x}>{x}</button>)}</div>
<div className="artistTags" aria-label="按收录歌曲数排列的歌手">{rankedArtists.map((item,index)=><button className={artist===item.name?'active':''} onClick={()=>chooseArtist(item.name)} key={item.name}><b>{index+1}</b>{item.name}<small>{item.count}</small></button>)}</div>
    {!!letters.length&&<nav className="letterIndex" aria-label="按歌名首字母索引"><span>A–Z</span>{letters.map(letter=><a href={`#song-group-${letter}`} key={letter}>{letter}</a>)}</nav>}
    <div className="songList">{letters.map(letter=><section className="songGroup" id={`song-group-${letter}`} key={letter}><b className="songGroupLetter">{letter}</b>{filtered.filter(s=>s.initial===letter).map(s=><button className={`songCard ${selected.id===s.id?'selected':''}`} onClick={()=>setId(s.id)} key={s.id}><span className="songTitleLine"><i>{s.language}</i><strong>{s.title}</strong></span><span>{s.artist} · {s.year}{s.album&&` · ${s.album}`}</span></button>)}</section>)}{!filtered.length&&<p>没有找到匹配歌曲。</p>}</div>
   </aside>
   <article className="detail" ref={detailRef}><div className="detailHead"><div className="detailTitle"><span className="eyebrow">{selected.language} · {selected.system}</span><h2>{selected.title}</h2><p>{selected.artist} · {selected.year} · {selected.album}</p></div><img className="albumCover" src={selected.cover} alt={`${selected.artist}《${selected.album}》专辑封面`} onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src="/favicon.svg";}}/></div>{selected.lines.map(normalizeLyricLine).map((line,n)=><section className="lyricBlock alignedBlock" key={n}>{line.singer&&<span className={`singerTag singer-${line.singer}`}>{line.singer}</span>}<small>{String(n+1).padStart(2,'0')}</small><div className="tokenLine">{line.tokens.map((token,index)=><div className={`tokenCell ${!token.phonetic?'punctuation':''}`} key={`${n}-${index}`}><span className="tokenLyric">{token.text}</span><span className="tokenPhonetic">{token.phonetic || '\u00a0'}</span><span className="tokenNear">{token.near || '\u00a0'}</span></div>)}</div></section>)}<footer><a href={selected.url} target="_blank" rel="noreferrer">版本来源：{selected.source} ↗</a></footer></article>
  </section>
 </main>
}
