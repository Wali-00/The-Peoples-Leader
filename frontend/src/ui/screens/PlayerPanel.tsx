import { useState } from "react";
import { useAccount } from "../../game/accountStore";
import { Panel } from "./Panel";

type Tab = "login" | "register";

/** Login or make a new account (username + password) so saves go to the server. */
export function PlayerPanel() {
  const { status, profile, login, register, logout, check } = useAccount();
  const [tab, setTab] = useState<Tab>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** Checks the form before asking the server. Returns a Bangla message, or '' if fine. */
  const problem = (): string => {
    if (!/^[a-zA-Z0-9_]{3,40}$/.test(username.trim()))
      return "ইউজারনেম ৩-৪০ অক্ষর, শুধু ইংরেজি অক্ষর, সংখ্যা আর _";
    if (password.length < 4) return "পাসওয়ার্ড কমপক্ষে ৪ অক্ষর";
    if (tab === "register" && password !== password2)
      return "দুইটা পাসওয়ার্ড মিলছে না";
    return "";
  };

  const submit = async () => {
    const p = problem();
    if (p) return setError(p);
    setBusy(true);
    setError("");
    try {
      if (tab === "login") await login(username.trim(), password);
      else await register(username.trim(), password);
      setPassword("");
      setPassword2("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "সার্ভারে সমস্যা");
    } finally {
      setBusy(false);
    }
  };

  const switchTab = (t: Tab) => {
    setTab(t);
    setError("");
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
        <>
          <div className="tabs">
            <button
              className={tab === "login" ? "active" : ""}
              onClick={() => switchTab("login")}
            >
              লগইন
            </button>
            <button
              className={tab === "register" ? "active" : ""}
              onClick={() => switchTab("register")}
            >
              নতুন অ্যাকাউন্ট
            </button>
          </div>
          <form
            className="account-form"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <input
              autoFocus
              maxLength={40}
              autoComplete="username"
              placeholder="ইউজারনেম (ইংরেজি অক্ষর, সংখ্যা, _ )"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              type="password"
              maxLength={72}
              autoComplete={
                tab === "login" ? "current-password" : "new-password"
              }
              placeholder="পাসওয়ার্ড"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {tab === "register" && (
              <input
                type="password"
                maxLength={72}
                autoComplete="new-password"
                placeholder="আবার পাসওয়ার্ড"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
              />
            )}
            <button type="submit" disabled={busy}>
              {tab === "login" ? "ঢুকো" : "অ্যাকাউন্ট বানাও"}
            </button>
          </form>
        </>
      )}
      {error && <p className="form-error">{error}</p>}
    </Panel>
  );
}
