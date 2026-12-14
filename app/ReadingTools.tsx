'use client';
import {useEffect,useState} from 'react';
type Token={id:string;text:string;phonetic:string;near:string};
type Song={id:string;version:string;note:string;language:string;lines:{id:string;tokens:Token[]}[];editorial:{status:string;rulesVersion:string;reviewedAt:string|null;reviewer:string|null}};
type Change={id:string;songId:string;tokenId:string;before:{text:string;phonetic:string;near:string};after:{text:string;phonetic:string;near:string};reason:string;source:string;createdAt:string};
export function ReadingHelp({song}:{song:Song}){return <details className="readingHelp"><summary>版本与注音说明</summary><p>{song.version} · {song.editorial.status==='reviewed'?`已审校 · ${song.editorial.reviewer} · ${song.editorial.reviewedAt}`:'已有注音，完整审校记录待补'}</p><p>{song.note}</p><p>逐字三行依次是歌词、标准注音、普通话近音。近音优先用常见汉字，普通话无相近字时以最接近的拼音拼写，仅帮助起步，不能代替韵尾和声调；歌曲演唱读法请结合本曲版本说明。</p>{song.language==='粤语'?<p>粤拼数字标声调：1 高平、2 高升、3 中平、4 低降、5 低升、6 低平。<a href="https://jyutping.org/en/learn/" target="_blank" rel="noreferrer">粤拼学习说明</a></p>:<p>台罗采用本调数字 1、2、3、4、5、7、8；连续语流可能变调，不能把本调数字当作逐字演唱音高。<a href="https://sutian.moe.edu.tw/zh-hant/piantsip/tailo-phiautsu-suatbing/" target="_blank" rel="noreferrer">教育部台罗说明</a></p>}<p>注音记录版本：{song.editorial.rulesVersion}</p></details>}
export function Corrections({song}:{song:Song}){
 const [changes,setChanges]=useState<Change[]>([]),[message,setMessage]=useState(''),[lineId,setLineId]=useState(song.lines[0].id),[tokenId,setTokenId]=useState(song.lines[0].tokens[0].id);
 // eslint-disable-next-line react-hooks/set-state-in-effect -- Load the browser-owned correction draft after hydration.
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem('versetongue-corrections-v1')||'[]');if(Array.isArray(saved))setChanges(saved)}catch{setMessage('纠错记录读取失败，可先导出当前内容。')}},[]);
 const line=song.lines.find(l=>l.id===lineId)||song.lines[0],token=line.tokens.find(t=>t.id===tokenId)||line.tokens[0];
 function download(){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,changes},null,2)],{type:'application/json'}));a.href=url;a.download='Didaolect-待审校.json';a.click();URL.revokeObjectURL(url)}
 return <details className="corrections"><summary>报告字词问题 · 待审校 {changes.length}</summary><form key={`${song.id}-${token.id}`} onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget),next=[...changes,{id:crypto.randomUUID(),songId:song.id,tokenId:token.id,before:{text:token.text,phonetic:token.phonetic,near:token.near},after:{text:String(data.get('text')),phonetic:String(data.get('phonetic')),near:String(data.get('near'))},reason:String(data.get('reason')),source:String(data.get('source')),createdAt:new Date().toISOString()}];setChanges(next);try{localStorage.setItem('versetongue-corrections-v1',JSON.stringify(next));setMessage('已保存到本机待审校列表，尚未改动歌词。')}catch{setMessage('本机保存失败；当前内容仍可导出，请先导出再离开。')}}}>
  <label>歌词行<select value={line.id} onChange={e=>{setLineId(e.target.value);setTokenId('')}}>{song.lines.map((l,i)=><option key={l.id} value={l.id}>{i+1} · {l.tokens.slice(0,6).map(t=>t.text).join('')}</option>)}</select></label>
  <label>字词<select value={token.id} onChange={e=>setTokenId(e.target.value)}>{line.tokens.map((t,i)=><option key={t.id} value={t.id}>{i+1} · {t.text} · {t.phonetic}</option>)}</select></label>
  {(['text','phonetic','near'] as const).map((k,i)=><label key={k}>{['建议歌词','建议注音','建议近音'][i]}<input name={k} defaultValue={token[k]} required={k==='text'} maxLength={80}/></label>)}
  <label>问题与理由<input name="reason" required maxLength={500}/></label><label>依据（版本、时间点或来源链接）<input name="source" required maxLength={500}/></label><button>加入待审校</button>
 </form><p role="status">{message}</p><button type="button" onClick={download} disabled={!changes.length}>导出待审校记录</button></details>
}
