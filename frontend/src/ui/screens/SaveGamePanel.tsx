import { useEffect, useState } from 'react';
import { SaveManager, type SaveData } from '../../game/SaveManager';
import { savePlace } from '../../game/savePlace';
import { useUi } from '../uiStore';
import { Panel } from './Panel';

/** Asks for a name and saves. The game passes in how to read its current state. */
export function SaveGamePanel({ getState }: { getState: () => Omit<SaveData, 'id' | 'name' | 'savedAt'> }) {
  const { openPanel, showToast } = useUi();
  const [name, setName] = useState('');
  const [saves, setSaves] = useState<SaveData[]>([]);
  useEffect(() => {
    SaveManager.get().list().then(setSaves);
  }, []);

  const save = async (n: string) => {
    try {
      const data = await SaveManager.get().save(n, getState());
      showToast(`সেভ হয়েছে: ${data.name}`);
      openPanel(null);
    } catch (e) {
      console.error('Save failed', e);
      showToast('সেভ হয়নি, আবার চেষ্টা করো'); // e.g. the server is off
    }
  };

  return (
    <Panel title="সেভ গেম · Save Game">
      <form
        className="save-form"
        onSubmit={(e) => {
          e.preventDefault();
          save(name);
        }}
      >
        <input autoFocus maxLength={30} placeholder="সেভের নাম লিখুন (যেমন: জেল থেকে পালানো)" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" disabled={!name.trim()}>
          সেভ
        </button>
      </form>
      {saves.length > 0 && <p className="hint">আগের সেভের উপর লিখতে নিচের নামে চাপুন:</p>}
      <ul className="save-list">
        {saves.map((s) => (
          <li key={s.id}>
            <button className="save-item" onClick={() => save(s.name)}>
              <b>{s.name}</b>
              <span>{savePlace(s)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
