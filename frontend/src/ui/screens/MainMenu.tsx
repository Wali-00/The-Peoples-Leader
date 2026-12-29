import { useEffect } from 'react';
import { AudioManager } from '../../audio/AudioManager';
import { useUi } from '../uiStore';
import { CreditsPanel } from './CreditsPanel';
import { ExitConfirm } from './ExitConfirm';
import { LoadGamePanel } from './LoadGamePanel';
import { SettingsPanel } from './SettingsPanel';
import { MenuButton } from './MenuButton';
import { PlayerPanel } from './PlayerPanel';
import { NewGameConfirm } from './NewGameConfirm';
import { useAccount } from '../../game/accountStore';
import { useMissions } from '../../game/missionStore';
import { MISSIONS } from '../../game/missions/missions';
import { stageNow } from '../../game/storyStage';

export function MainMenu() {
  const { panel, openPanel, startNewGame, resumeStory, enterVillage } = useUi();
  const stage = stageNow();
  const mission = MISSIONS[useMissions((s) => s.now)];
  const { status, profile, check } = useAccount();

  useEffect(() => {
    AudioManager.get().playMusic('intro-dark.mp3');
    check(); // is the Spring Boot server running?
  }, [check]);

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
          {stage && (
            <MenuButton
              bn="চালিয়ে যাও"
              en={stage === 'village' ? `মিশন ${mission.letter} · ${mission.title}` : 'Continue'}
              onClick={resumeStory}
            />
          )}
          <MenuButton bn="নতুন খেলা" en="New Game" onClick={stage ? () => openPanel('newGame') : startNewGame} />
          {stage !== 'village' && <MenuButton bn="ভালোপুর গ্রাম" en="Village" onClick={enterVillage} />}
          <MenuButton bn="লোড গেম" en="Load Game" onClick={() => openPanel('load')} />
          <MenuButton bn="প্লেয়ার" en="Player" onClick={() => openPanel('player')} />
          <MenuButton bn="সেটিংস" en="Settings" onClick={() => openPanel('settings')} />
          <MenuButton bn="ক্রেডিট" en="Credits" onClick={() => openPanel('credits')} />
          <MenuButton bn="বের হও" en="Exit" onClick={() => openPanel('exitConfirm')} />
        </nav>
      </div>

      <button className={`account-badge ${status}`} onClick={() => openPanel('player')}>
        <span className="dot" />
        {status === 'online' ? (profile ? profile.displayName : 'অনলাইন · লগইন করো') : status === 'offline' ? 'অফলাইন' : '...'}
      </button>

      {panel === 'newGame' && <NewGameConfirm />}
      {panel === 'load' && <LoadGamePanel />}
      {panel === 'player' && <PlayerPanel />}
      {panel === 'settings' && <SettingsPanel />}
      {panel === 'credits' && <CreditsPanel />}
      {panel === 'exitConfirm' && <ExitConfirm />}
    </div>
  );
}
