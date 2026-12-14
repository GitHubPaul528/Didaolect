export type Lang = '粤语' | '闽南语';
export type Singer = '女' | '男' | '合';

export type Token = {
  id: string;
  text: string;
  phonetic: string;
  near: string;
};

export type LyricLine = {
  id: string;
  singer?: Singer;
  tokens: Token[];
};

export type PublicEditorial = {
  status: string;
  rulesVersion: string;
  reviewedAt: string | null;
  reviewer: string | null;
};

export type CatalogIndexEntry = {
  id: string;
  title: string;
  initial: string;
  artist: string;
  aliases?: string[];
  language: Lang;
  system: string;
  version: string;
  album: string;
  cover: string;
  year: number;
  source: string;
  url: string;
  note: string;
  editorial: PublicEditorial;
};

export type PublicSong = CatalogIndexEntry & {
  lines: LyricLine[];
};
