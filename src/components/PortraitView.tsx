import { useI18n, type Locale } from '../i18n/translations';
import { PORTRAIT_VIEWS, portraitFamily, type StudioCharacter } from '../types/live2d';

const labels: Record<Locale, [string, string, string]> = {
  'zh-TW': ['菲比朝向', '正面', '左 45°'],
  'zh-CN': ['菲比朝向', '正面', '左 45°'],
  en: ['Phebe view', 'Front', 'Left 45°'],
  ja: ['フィービーの向き', '正面', '左 45°'],
  ko: ['피비 방향', '정면', '왼쪽 45°'],
};

const rolleiLabels: Record<Locale, string> = {
  'zh-TW': 'Rollei 朝向', 'zh-CN': 'Rollei 朝向', en: 'Rollei view',
  ja: 'Rollei の向き', ko: 'Rollei 방향',
};

interface Props {
  id: StudioCharacter['id'];
  onChange: (id: StudioCharacter['id']) => void;
}

export function PortraitView({ id, onChange }: Props) {
  const { locale } = useI18n();
  const family = portraitFamily(id);
  if (!family) return null;
  const [title, front, left] = labels[locale];
  const label = family === 'phebe' ? title : rolleiLabels[locale];
  return (
    <div role="group" aria-label={label}
      className="ml-auto flex shrink-0 rounded-full p-0.5 bg-[var(--md-sys-color-surface-container-high)]">
      {PORTRAIT_VIEWS[family].map(view => (
        <button type="button" key={view} aria-pressed={view === id}
          onClick={() => onChange(view)}
          className="md3-interactive cursor-pointer h-8 lg:h-7 px-3 text-xs font-semibold rounded-full aria-pressed:bg-[var(--md-sys-color-primary)] aria-pressed:text-[var(--md-sys-color-on-primary)]">
          {view === family ? front : left}
        </button>
      ))}
    </div>
  );
}
