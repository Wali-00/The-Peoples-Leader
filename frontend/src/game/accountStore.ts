import { create } from 'zustand';
import { ApiClient } from './ApiClient';
import { ApiSaveStorage } from './ApiSaveStorage';
import { LocalSaveStorage, SaveManager } from './SaveManager';

export interface PlayerProfile {
  id: number;
  username: string;
  displayName: string;
}

type Status = 'checking' | 'online' | 'offline';

interface AccountState {
  status: Status;
  profile: PlayerProfile | null;
  /** Looks for the server and picks where saves go. */
  check: () => Promise<void>;
  /** Logs in (or creates) a player on the server by username. */
  login: (username: string) => Promise<void>;
  logout: () => void;
}

const KEY = 'tpl.player';

function storedProfile(): PlayerProfile | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as PlayerProfile | null;
  } catch {
    return null;
  }
}

/** Server online + logged in = saves in MySQL. Otherwise saves stay in this browser. */
function pickStorage(status: Status, profile: PlayerProfile | null): void {
  SaveManager.get().useStorage(
    status === 'online' && profile ? new ApiSaveStorage(profile.id) : new LocalSaveStorage(),
  );
}

/** Who is playing and whether the server is reachable (Zustand store). */
export const useAccount = create<AccountState>((set, get) => ({
  status: 'checking',
  profile: storedProfile(),

  check: async () => {
    set({ status: 'checking' });
    const status: Status = (await ApiClient.isOnline()) ? 'online' : 'offline';
    set({ status });
    pickStorage(status, get().profile);
  },

  login: async (username) => {
    const profile = await ApiClient.request<PlayerProfile>('POST', '/api/players', { username });
    localStorage.setItem(KEY, JSON.stringify(profile));
    set({ profile, status: 'online' });
    pickStorage('online', profile);
  },

  logout: () => {
    localStorage.removeItem(KEY);
    set({ profile: null });
    pickStorage(get().status, null);
  },
}));
