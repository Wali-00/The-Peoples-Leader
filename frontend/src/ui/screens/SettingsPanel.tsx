import { useEffect, useState } from 'react';
import { SettingsManager, type FpsLimit, type GraphicsLevel, type Settings } from '../../game/SettingsManager';
import { Panel } from './Panel';

const LEVELS: { id: GraphicsLevel; bn: string; en: string; hint: string }[] = [
  {
    id: 'smooth',
    bn: 'স্মুথ',
    en: 'Smooth',
    hint: 'ছবি হালকা, ঘাস আর ছায়া কম। দুর্বল ল্যাপটপে সবচেয়ে ভালো চলে।',
  },
  {
    id: 'standard',
    bn: 'স্ট্যান্ডার্ড',
    en: 'Standard',
    hint: 'মানুষের ছায়া, পানিতে প্রতিবিম্ব আর কাছের ঘাস। বেশিরভাগ ল্যাপটপের জন্য।',
  },
  {
    id: 'ultra',
    bn: 'আল্ট্রা',
    en: 'Ultra',
    hint: 'বেশি ঘাস, কোণায় নরম ছায়া, বাতির আভা। ভালো গ্রাফিক্স কার্ড লাগবে।',
  },
  {
    id: 'max',
    bn: 'ম্যাক্স',
    en: 'Max',
    hint: 'সবচেয়ে পরিষ্কার ছবি, ঘন ঘাস, অনেক দূর পর্যন্ত মানুষ। শক্তিশালী গ্রাফিক্স কার্ডের জন্য।',
  },
];
const FPS: { id: FpsLimit; label: string }[] = [
  { id: 30, label: '30 FPS' },
  { id: 60, label: '60 FPS' },
  { id: 0, label: 'Unlimited' },
];
const SLIDERS: { key: 'master' | 'music' | 'voice' | 'effects'; bn: string; en: string }[] = [
  { key: 'master', bn: 'মোট আওয়াজ', en: 'Master' },
  { key: 'music', bn: 'মিউজিক', en: 'Music' },
  { key: 'voice', bn: 'ভয়েস', en: 'Voice' },
  { key: 'effects', bn: 'ইফেক্ট সাউন্ড', en: 'Effects' },
];

export function SettingsPanel() {
  const manager = SettingsManager.get();
  const [s, setS] = useState<Settings>(manager.value);
  useEffect(() => manager.subscribe(setS), [manager]);

  return (
    <Panel title="সেটিংস · Settings">
      <h3>আওয়াজ · Sound</h3>
      {SLIDERS.map((sl) => (
        <label key={sl.key} className="slider-row">
          <span>
            {sl.bn} <small>{sl.en}</small>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(s[sl.key] * 100)}
            onChange={(e) => manager.update({ [sl.key]: Number(e.target.value) / 100 })}
          />
          <b>{Math.round(s[sl.key] * 100)}</b>
        </label>
      ))}

      <h3>গ্রাফিক্স · Graphics</h3>
      <div className="choice-row">
        {LEVELS.map((l) => (
          <button key={l.id} className={s.graphics === l.id ? 'on' : ''} onClick={() => manager.update({ graphics: l.id })}>
            {l.bn}
            <small>{l.en}</small>
          </button>
        ))}
      </div>
      <p className="hint">{LEVELS.find((l) => l.id === s.graphics)?.hint}</p>

      <h3>ফ্রেম রেট · Frame rate</h3>
      <div className="choice-row">
        {FPS.map((f) => (
          <button key={f.id} className={s.fps === f.id ? 'on' : ''} onClick={() => manager.update({ fps: f.id })}>
            {f.label}
          </button>
        ))}
      </div>

      <button className="link-btn" onClick={() => manager.reset()}>
        ডিফল্টে ফেরাও · Reset to default
      </button>
    </Panel>
  );
}
