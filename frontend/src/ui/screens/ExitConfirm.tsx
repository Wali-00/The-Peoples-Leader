import { useUi } from '../uiStore';
import { Panel } from './Panel';

/**
 * Browsers only let a page close a tab that the page opened itself.
 * So we try window.close(), and if the tab stays open we show a goodbye screen.
 */
export function ExitConfirm() {
  const { openPanel, goTo } = useUi();
  const exit = () => {
    window.close();
    setTimeout(() => goTo('exit'), 150);
  };
  return (
    <Panel title="বের হবেন? · Exit?">
      <p className="hint">খেলা বন্ধ করতে চান? মিশনের অগ্রগতি নিজে থেকেই সেভ থাকে। পরে "ভালোপুর গ্রাম" চাপুন।</p>
      <div className="choice-row">
        <button className="on" onClick={exit}>
          হ্যাঁ, বের হও
        </button>
        <button onClick={() => openPanel(null)}>না, থাকো</button>
      </div>
    </Panel>
  );
}

export function GoodbyeScreen() {
  const goTo = useUi((s) => s.goTo);
  return (
    <div className="loading">
      <div className="loading-title">খেলার জন্য ধন্যবাদ</div>
      <div className="loading-sub">THANKS FOR PLAYING</div>
      <p className="loading-text">এখন ট্যাবটি বন্ধ করতে পারেন।</p>
      <button className="link-btn" onClick={() => goTo('menu')}>
        মেনুতে ফিরে যাও
      </button>
    </div>
  );
}
