import { ChevronDown } from 'lucide-react';
import { STUDIO_CHARACTERS, type StudioCharacter } from '../types/live2d';
import { useI18n } from '../i18n/translations';

type CharacterId = StudioCharacter['id'];
export function CharacterSelect({ id, onChange }: { id: CharacterId; onChange: (value: CharacterId) => void }) {
  const { t, locale } = useI18n();
  return (
    <label className="relative flex min-w-0 items-center gap-1.5 font-bold text-[14px] rounded-lg px-1 focus-within:ring-2">
      <span className="truncate">{t.charNames[id].name}</span>
      <ChevronDown size={15} className="shrink-0" />
      <select className="absolute inset-0 w-full opacity-0 cursor-pointer"
        aria-label={locale.startsWith('zh') ? '角色' : 'Character'} value={id}
        onChange={e => onChange(e.target.value as CharacterId)}>
        {STUDIO_CHARACTERS.map(c => <option key={c.id} value={c.id}>{t.charNames[c.id].name}</option>)}
      </select>
    </label>
  );
}
