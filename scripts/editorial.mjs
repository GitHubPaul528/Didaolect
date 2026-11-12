import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import crypto from 'node:crypto';

export function reviewProposal(songs,proposal){
 if(proposal.schema!==1||!Array.isArray(proposal.changes)||!proposal.changes.length)throw Error('需要 schema 1 的非空 changes');
 const next=structuredClone(songs),diff=[],seen=new Set();
 for(const change of proposal.changes){
  const song=next.find(s=>s.id===change.songId);if(!song)throw Error('歌曲不存在');
  const token=song.lines.flatMap(l=>l.tokens).find(t=>t.id===change.tokenId);if(!token)throw Error('字词标识不存在，不能按位置猜测');
  if(seen.has(token.id))throw Error('同一字词重复修改');seen.add(token.id);
  if(!change.reason?.trim()||!change.source?.trim())throw Error('需填写修改理由与依据');
  for(const key of ['text','phonetic','near']){
   if(typeof change.before?.[key]!=='string'||token[key]!==change.before[key])throw Error('原值已变化，请重新比较');
   if(typeof change.after?.[key]!=='string'||change.after[key].length>80)throw Error('修改值无效');
  }
  diff.push({songId:song.id,tokenId:token.id,before:{...change.before},after:{...change.after},reason:change.reason,source:change.source});
  Object.assign(token,change.after);
  song.editorial={...song.editorial,status:'pending-review',reviewedAt:null,reviewer:null};
 }
 return {songs:next,diff};
}
export function validatePublication(song){
 const e=song.editorial;
 if(!e?.versionConfirmed||!e?.textPermission||!e?.rulesVersion||!e?.reviewedAt||!e?.reviewer||!e?.reviewEvidence)throw Error('版本、文本可用依据、规则版本、审校人/日期/记录缺一不可');
 return true;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [command,input,...rest]=process.argv.slice(2),root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),file=path.join(root,'data/songs.json');
 try{
  const raw=fs.readFileSync(file,'utf8'),songs=JSON.parse(raw);let next,diff;
  if(command==='preview'||command==='apply'){
   const result=reviewProposal(songs,JSON.parse(fs.readFileSync(input,'utf8')));next=result.songs;diff=result.diff;
   if(command==='preview'){console.log(JSON.stringify(diff,null,2));process.exit(0);}
   const reviewer=rest[rest.indexOf('--reviewer')+1];if(!rest.includes('--reviewer')||!reviewer?.trim())throw Error('apply 需要 --reviewer 审校人');
   diff=diff.map(d=>({...d,reviewer}));
  }else if(command==='publish'){
   next=structuredClone(songs);const s=next.find(s=>s.id===input);if(!s)throw Error('歌曲不存在');validatePublication(s);s.editorial.status='reviewed';diff=[{songId:input,action:'publish',evidence:s.editorial}];
  }else throw Error('用法: preview 修改.json | apply 修改.json --reviewer 姓名 | publish 歌曲ID');
  const stamp=new Date().toISOString(),batch=crypto.randomUUID();
  next.forEach(s=>{if(diff.some(d=>d.songId===s.id))s.editorial={...s.editorial,history:[...(s.editorial?.history||[]),{batch,at:stamp,changes:diff.filter(d=>d.songId===s.id)}]};});
  const backup=path.join(root,'data/editorial-backups');fs.mkdirSync(backup,{recursive:true});fs.writeFileSync(path.join(backup,batch+'.json'),raw,{flag:'wx'});
  if(fs.readFileSync(file,'utf8')!==raw)throw Error('数据已变化，请重试');
  const temp=file+'.'+batch+'.tmp';fs.writeFileSync(temp,JSON.stringify(next,null,2)+'\n');fs.renameSync(temp,file);
  console.log(JSON.stringify({batch,changes:diff.length,status:'written; annotations remain pending until publication review'}));
 }catch(error){console.error(error.message);process.exit(1);}
}
