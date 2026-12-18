import { ChevronDown } from 'lucide-react';
import { portraitFamily, STUDIO_CHARACTERS, type StudioCharacter } from '../types/live2d';
import { useI18n } from '../i18n/translations';

type CharacterId = StudioCharacter['id'];
export function CharacterSelect({ id, onChange }: { id: CharacterId; onChange: (value: CharacterId) => void }) {
  const { t, locale } = useI18n();
  // Both projections share the same entry. The expression panel selects the angle.
  const character = portraitFamily(id) ?? id;
  return (
    <label className="relative flex min-w-0 items-center gap-1.5 font-bold text-[14px] rounded-lg px-1 focus-within:ring-2">
      <span className="truncate">{t.charNames[character].name}</span>
      <ChevronDown size={15} className="shrink-0" />
      <select className="absolute inset-0 w-full opacity-0 cursor-pointer"
        aria-label={locale.startsWith('zh') ? '角色' : 'Character'} value={character}
        onChange={e => onChange(e.target.value as CharacterId)}>
        {STUDIO_CHARACTERS.filter(c => (portraitFamily(c.id) ?? c.id) === c.id).map(c => <option key={c.id} value={c.id}>{t.charNames[c.id].name}</option>)}
      </select>
    </label>
  );
}
