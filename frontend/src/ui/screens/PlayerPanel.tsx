import { useState } from "react";
import { useAccount } from "../../game/accountStore";
import { Panel } from "./Panel";

/** Log in with a username so saves go to the server (MySQL). */
export function PlayerPanel() {
  const { status, profile, login, logout, check } = useAccount();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await login(name.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "লগইন হয়নি");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="প্লেয়ার · Player">
      {status === "checking" && <p className="hint">সার্ভার খোঁজা হচ্ছে...</p>}

      {status === "offline" && (
        <>
          <p className="hint">
            সার্ভার পাওয়া যায়নি, তাই সেভ এই ব্রাউজারেই থাকবে। ব্যাকএন্ড চালু
            করে আবার চেষ্টা করো।
          </p>
          <button className="small-btn" onClick={check}>
            আবার খোঁজো
          </button>
        </>
      )}

      {status === "online" && profile && (
        <>
          <p>
            খেলছে: <b>{profile.displayName}</b>{" "}
            <span className="hint">(@{profile.username})</span>
          </p>
          <button className="small-btn" onClick={logout}>
            লগ আউট
          </button>
        </>
      )}

      {status === "online" && !profile && (
        <form
          className="save-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            autoFocus
            maxLength={40}
            placeholder="ইউজারনেম (ইংরেজি অক্ষর, সংখ্যা, _ )"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" disabled={busy || name.trim().length < 3}>
            ঢুকো
          </button>
        </form>
      )}
      {error && <p className="form-error">{error}</p>}
    </Panel>
  );
}
