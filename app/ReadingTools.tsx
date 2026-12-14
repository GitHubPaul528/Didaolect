'use client';
import {useEffect, useId, useRef, useState} from 'react';

type Song = {
  version: string;
  note: string;
  language: string;
  editorial: {
    status: string;
    rulesVersion: string;
    reviewedAt: string | null;
    reviewer: string | null;
  };
};

export function ReadingHelp({ song }: { song: Song }) {
  const [mode, setMode] = useState<'closed' | 'hover' | 'focus' | 'pinned'>('closed');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const open = mode !== 'closed';
  const cantonese = song.language === '粤语';
  const { editorial } = song;

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setMode('closed');
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (root.current?.contains(document.activeElement)) trigger.current?.focus();
      setMode('closed');
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div
      className="readingHelp"
      ref={root}
      onPointerEnter={e => {
        if (e.pointerType === 'mouse' && !open) setMode('hover');
      }}
      onPointerLeave={() => { if (mode === 'hover') setMode('closed'); }}
      onFocus={e => {
        if (e.target.matches(':focus-visible') && mode !== 'pinned') setMode('focus');
      }}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) setMode('closed');
      }}
    >
      <button
        type="button"
        className="helpTrigger"
        ref={trigger}
        aria-label="版本与注音说明"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setMode(mode === 'pinned' ? 'closed' : 'pinned')}
      >
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9.25" />
          <path d="M12 11v5M12 7.8v.1" strokeWidth="2.2" />
        </svg>
      </button>
      <div id={id} hidden={!open} className="helpBubble">
        <div className="helpContent">
          <section>
            <h3>本曲</h3>
            <p>{song.version}</p>
            {song.note && <p>{song.note}</p>}
            <p className="helpMeta">
              {editorial.status === 'reviewed'
                ? `已审校 · ${editorial.reviewer} · ${editorial.reviewedAt}`
                : '已有注音，完整审校记录待补'}
              <br />注音记录版本：{editorial.rulesVersion}
            </p>
          </section>
          <section>
            <h3>{cantonese ? '粤拼' : '台罗'}</h3>
            <p>歌词下方依次是标准注音和普通话近音。近音用常见汉字或拼音辅助跟唱，韵尾和声调请看标准注音。</p>
            {cantonese ? (
              <p>粤拼用数字标声调。1 高平、2 高升、3 中平、4 低降、5 低升、6 低平。<a href="https://jyutping.org/en/learn/" target="_blank" rel="noreferrer">粤拼学习说明 ↗</a></p>
            ) : (
              <p>台罗用 1、2、3、4、5、7、8 标本调。连读时可能变调，数字不代表演唱时的实际音高。<a href="https://sutian.moe.edu.tw/zh-hant/piantsip/tailo-phiautsu-suatbing/" target="_blank" rel="noreferrer">教育部台罗说明 ↗</a></p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
