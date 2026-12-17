import { Panel } from './Panel';

const TEAM = ['Wali', 'Tanvir', 'Israt', 'Onik'];

export function CreditsPanel() {
  return (
    <Panel title="ক্রেডিট · Credits">
      <div className="credits">
        <h3>ডেভেলপার · Developers</h3>
        {TEAM.map((n) => (
          <div key={n} className="credit-name">
            {n}
          </div>
        ))}
        <h3>মিউজিক · Music</h3>
        <div className="credit-small">"Dark" by Paulyudin (Pixabay)</div>
        <h3>ক্যারেক্টার ও অ্যানিমেশন · Characters</h3>
        <div className="credit-small">Mixamo (Adobe)</div>
        <div className="credit-small">AOOP Project · United International University</div>
      </div>
    </Panel>
  );
}
