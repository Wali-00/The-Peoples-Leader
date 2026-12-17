import { useEffect } from 'react';
import { AudioManager } from '../../audio/AudioManager';
import { useUi } from '../uiStore';
import { CreditsPanel } from './CreditsPanel';
import { ExitConfirm } from './ExitConfirm';
import { LoadGamePanel } from './LoadGamePanel';
import { SettingsPanel } from './SettingsPanel';
import { MenuButton } from './MenuButton';

export function MainMenu() {
  const { panel, openPanel, startNewGame } = useUi();

  useEffect(() => {
    AudioManager.get().playMusic('intro-dark.mp3');
  }, []);

  return (
    <div className="menu">
      <div className="menu-bg" />
      <div className="menu-lights" />
      <div className="menu-dust">
        {Array.from({ length: 40 }, (_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 1.7) % 12}s`, animationDuration: `${10 + (i % 7) * 2}s` }} />
        ))}
      </div>
      <div className="menu-shade" />

      <div className="menu-content">
        <div className="menu-title">জনতার নেতা</div>
        <div className="menu-sub">THE PEOPLE'S LEADER</div>
        <div className="menu-tag">পরিবর্তন শুরু হয় একটি কণ্ঠ থেকে</div>

        <nav className="menu-list">
          <MenuButton bn="নতুন খেলা" en="New Game" onClick={startNewGame} />
          <MenuButton bn="লোড গেম" en="Load Game" onClick={() => openPanel('load')} />
          <MenuButton bn="সেটিংস" en="Settings" onClick={() => openPanel('settings')} />
          <MenuButton bn="ক্রেডিট" en="Credits" onClick={() => openPanel('credits')} />
          <MenuButton bn="বের হও" en="Exit" onClick={() => openPanel('exitConfirm')} />
        </nav>
      </div>

      {panel === 'load' && <LoadGamePanel />}
      {panel === 'settings' && <SettingsPanel />}
      {panel === 'credits' && <CreditsPanel />}
      {panel === 'exitConfirm' && <ExitConfirm />}
    </div>
  );
}
