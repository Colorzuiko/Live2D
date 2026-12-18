import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Search } from 'lucide-react';
import { EXPRESSION_PRESETS, type ExpressionAction } from '../types/live2d';
import { useI18n } from '../i18n/translations';

interface Props {
  actions?: ExpressionAction[];
  selected: string;
  onSelect: (id: string) => void;
}

export function ExpressionPicker({ actions, selected, onSelect }: Props) {
  const { t, locale } = useI18n();
  const [basic, setBasic] = useState(false);
  const [query, setQuery] = useState('');
  const [playing, setPlaying] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const zh = locale.startsWith('zh');
  const catalog = actions?.length && !basic;
  const filter = query.trim().toLowerCase();
  const items = catalog ? actions.filter(item =>
    [item.id, item.nameZh, item.name].some(s => s.toLowerCase().includes(filter))
  ) : EXPRESSION_PRESETS;
  const title = (item: ExpressionAction) => zh ? item.nameZh : item.name;
  const current = actions?.find(item => item.id === selected);
  const reset = t.exprNames.default;
  const autoLabel = playing ? (zh ? '暫停試播' : 'Pause') : (zh ? '依序試播表情' : 'Play expressions');
  const select = (id: string) => {
    setPlaying(false);
    onSelect(id);
  };

  // The catalog stays available during a view swap and clears between characters.
  useEffect(() => {
    if (!actions) {
      setQuery('');
      setBasic(false);
    }
  }, [actions]);

  useEffect(() => {
    if (!playing || !actions || !current || basic) {
      setPlaying(false);
      return;
    }
    const next = actions[actions.indexOf(current) + 1];
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
    const timer = window.setTimeout(() => {
      if (next) onSelect(next.id);
      else setPlaying(false);
    }, 1900);
    return () => window.clearTimeout(timer);
  }, [actions, current, playing, basic, onSelect]);

  const togglePlayback = () => {
    if (!playing && actions) {
      setQuery('');
      onSelect(!current || current === actions.at(-1) ? actions[0].id : current.id);
    }
    setPlaying(!playing);
  };
  return (
    <>
      {!!actions?.length && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1 text-xs">
            <button type="button" onClick={() => setBasic(!basic)}
              className="cursor-pointer text-[var(--md-sys-color-primary)] font-semibold">
              {basic ? (zh ? '60 個表情' : '60 expressions') : (zh ? '基本表情' : 'Presets')}
            </button>
            <span className="truncate flex-1 text-right" aria-live="polite">
              {current ? current.id + ' ' + title(current) : t.exprNames[selected]}
            </span>
            {catalog && <button type="button" title={autoLabel} aria-label={autoLabel}
              onClick={togglePlayback} className="cursor-pointer grid place-items-center rounded-full size-8 shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
              {playing ? <Pause size={15}/> : <Play size={15}/>}
            </button>}
            <button type="button" className="cursor-pointer grid place-items-center size-8 shrink-0 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)]"
              title={reset} aria-label={reset} onClick={() => select('default')}><RotateCcw size={15}/></button>
          </div>
          {catalog && (
            <label className="flex gap-2 items-center bg-[var(--md-sys-color-surface-container)] border border-[var(--hig-separator)] rounded-xl px-2.5 py-1.5 focus-within:ring-1">
              <Search size={14} />
              <input type="search" className="w-full min-w-0 outline-none text-base lg:text-xs"
                aria-label={zh ? '搜尋表情' : 'Search expressions'}
                value={query} onChange={e => { setPlaying(false); setQuery(e.target.value); }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    const match = items.find(i => i.id === filter.padStart(2, '0')) ?? items[0];
                    if (match) select(match.id);
                  }
                }}
                placeholder={zh ? '搜尋編號或表情' : 'Search number or name'} />
              <span className="text-xs tabular-nums">{items.length}</span>
            </label>
          )}
        </div>
      )}
      <div ref={list} className={'grid gap-1.5 grid-cols-2 ' + (catalog
        ? 'studio-scroll overflow-y-auto overscroll-contain max-h-44 lg:max-h-[min(21dvh,204px)] content-start'
        : 'max-lg:grid-cols-4')}>
        {!items.length && <p className="col-span-2 text-center text-xs p-3">{zh ? '找不到表情' : 'No matches'}</p>}
        {items.map(item => {
          const active = selected === item.id;
          const label = catalog ? title(item) : t.exprNames[item.id] ?? item.nameZh;
          return (
            <button key={item.id} type="button" aria-pressed={active} title={label}
              onClick={() => select(item.id)}
              className={'md3-interactive cursor-pointer flex items-center gap-1.5 min-w-0 h-10 lg:h-8 px-2 border rounded-[11px] text-xs font-medium ' +
                (catalog ? '' : 'justify-center ') +
                (active ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)]')}>
              {catalog && <span className="text-[10px] tabular-nums opacity-70">{item.id}</span>}
              <span className={catalog ? "leading-tight line-clamp-2 text-left" : "truncate"}>{label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
