import { useEffect, useState } from 'react';
import { SaveManager, type SaveData } from '../../game/SaveManager';
import { savePlace } from '../../game/savePlace';
import { useUi } from '../uiStore';
import { Panel } from './Panel';

const when = (iso: string) =>
  new Date(iso).toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function LoadGamePanel() {
  const loadGame = useUi((s) => s.loadGame);
  const [saves, setSaves] = useState<SaveData[] | null>(null);
  const refresh = () => SaveManager.get().list().then(setSaves);
  useEffect(() => {
    refresh();
  }, []);

  return (
    <Panel title="লোড গেম · Load Game">
      {saves === null && <p className="hint">লোড হচ্ছে...</p>}
      {saves?.length === 0 && <p className="hint">এখনো কোনো সেভ নেই। খেলার মধ্যে Esc চেপে সেভ করুন।</p>}
      <ul className="save-list">
        {saves?.map((s) => (
          <li key={s.id}>
            <button className="save-item" onClick={() => loadGame(s)}>
              <b>{s.name}</b>
              <span>
                {savePlace(s)} · {when(s.savedAt)}
              </span>
            </button>
            <button
              className="save-delete"
              title="Delete"
              onClick={() => SaveManager.get().delete(s.id).then(refresh)}
            >
              🗑
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
