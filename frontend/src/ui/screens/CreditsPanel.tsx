import { SONG_CREDIT, TEAM } from '../team';
import { Panel } from './Panel';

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
        <div className="credit-small">{SONG_CREDIT}</div>
        <h3>ক্যারেক্টার ও অ্যানিমেশন · Characters</h3>
        <div className="credit-small">MakeHuman (CC0): মানুষ ও পোশাক</div>
        <div className="credit-small">Tripo AI: ঘরবাড়ি ও গরুর গাড়ি</div>
        <div className="credit-small">Mixamo (Adobe): অ্যানিমেশন</div>
        <h3>ওপেনিং ভিডিওর ভয়েস · Voices</h3>
        <div className="credit-small">ElevenLabs</div>
        <div className="credit-small">AOOP Project · United International University</div>
      </div>
    </Panel>
  );
}
