import { BUST_DEFAULTS } from '../engine/bustPhysics';
import { useI18n } from '../i18n/translations';
import type { PhysicsConfig } from '../types/live2d';
import { StudioSlider } from './StudioSlider';

const sliders = [
  { key: 'bustStrength', min: 0, max: 1.5, unit: '×' },
  { key: 'bustDamping', min: 0.25, max: 1, unit: '' },
  { key: 'bustFrequency', min: 1, max: 3, unit: ' Hz' },
] as const;

interface Props {
  config: PhysicsConfig;
  onChange: (patch: Partial<PhysicsConfig>) => void;
}

export function BustControls({ config, onChange }: Props) {
  const { t } = useI18n();
  if (!config.enabled || !config.bustEnabled) return null;
  return sliders.map(({ key, min, max, unit }) => (
    <StudioSlider
      key={key}
      label={t[key]}
      value={config[key]}
      min={min}
      max={max}
      step={0.05}
      defaultValue={BUST_DEFAULTS[key]}
      unit={unit}
      onChange={(v) => onChange({ [key]: v })}
    />
  ));
}
