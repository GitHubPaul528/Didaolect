export function normalizeSearch(value:unknown):string;
export function filterSongs<T extends {title:string;artist:string;language:string;aliases?:string[]}>(songs:T[],filters:{q?:string;lang?:string;artist?:string|null}):T[];
export function selectSong<T extends {id:string}>(songs:T[],id:string):T|null;
export function checkedPreferences(value:unknown):{scale:number;phonetic:boolean;near:boolean};
export function artistNames(credit: string): string[];
