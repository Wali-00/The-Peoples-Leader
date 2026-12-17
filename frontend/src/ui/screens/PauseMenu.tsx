import type { SaveData } from '../../game/SaveManager';
import { useUi } from '../uiStore';
import { LoadGamePanel } from './LoadGamePanel';
import { MenuButton } from './MenuButton';
import { SaveGamePanel } from './SaveGamePanel';
import { SettingsPanel } from './SettingsPanel';

export function PauseMenu({ getState }: { getState: () => Omit<SaveData, 'id' | 'name' | 'savedAt'> }) {
  const { panel, openPanel, setPaused, goTo } = useUi();
  return (
    <div className="pause">
      <div className="pause-box">
        <div className="menu-title small">বিরতি</div>
        <div className="menu-sub">PAUSED</div>
        <nav className="menu-list">
          <MenuButton bn="চালিয়ে যাও" en="Resume" onClick={() => setPaused(false)} />
          <MenuButton bn="সেভ গেম" en="Save Game" onClick={() => openPanel('save')} />
          <MenuButton bn="লোড গেম" en="Load Game" onClick={() => openPanel('load')} />
          <MenuButton bn="সেটিংস" en="Settings" onClick={() => openPanel('settings')} />
          <MenuButton bn="মূল মেনু" en="Main Menu" onClick={() => goTo('menu')} />
        </nav>
      </div>
      {panel === 'save' && <SaveGamePanel getState={getState} />}
      {panel === 'load' && <LoadGamePanel />}
      {panel === 'settings' && <SettingsPanel />}
    </div>
  );
}
