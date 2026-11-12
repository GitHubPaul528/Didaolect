const pairs={'損':'损','陳':'陈','歡':'欢','後':'后','軌':'轨','跡':'迹','遙':'遥','遠':'远','張':'张','學':'学','劉':'刘','華':'华','愛':'爱','時':'时','萬':'万','鄧':'邓'};
// Search aliases only; never convert the authoritative lyric text.
export const normalizeSearch=value=>String(value).normalize('NFKC').toLowerCase().replace(/[\s·、]/g,'').replace(/[損陳歡後軌跡遙遠張學劉華愛時萬鄧]/g,c=>pairs[c]);
export function filterSongs(songs,{q='',lang='全部',artist=null}={}){const key=normalizeSearch(q);return songs.filter(s=>(lang==='全部'||s.language===lang)&&(!artist||s.artist===artist)&&normalizeSearch([s.title,s.artist,...(s.aliases||[])].join(' ')).includes(key));}
export function selectSong(songs,id){return songs.find(s=>s.id===id)||songs[0]||null;}
export function checkedPreferences(value){return {scale:[1,1.15,1.3].includes(value?.scale)?value.scale:1,phonetic:value?.phonetic!==false,near:value?.near!==false};}
