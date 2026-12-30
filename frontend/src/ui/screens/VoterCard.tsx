import type { Voter } from "../../game/missions/vote";
import { bangla } from "../../game/styles";

/** One line of the voter list, large beside the face of the one who stands at the table. */
export function VoterCard({ photo, name, age, area, voted }: Voter) {
  return (
    <aside className="form-paper voter-card">
      <header>
        <small>ভালোপুর ইউনিয়ন পরিষদ নির্বাচন</small>
        <h2>ভোটার তালিকা</h2>
      </header>
      <img src={`${import.meta.env.BASE_URL}images/voters/${photo}.webp`} alt={name} />
      <dl>
        <dt>নাম</dt>
        <dd>{name}</dd>
        <dt>বয়স</dt>
        <dd>{bangla(age)} বছর</dd>
        <dt>এলাকা</dt>
        <dd>{area}</dd>
        <dt>ভোট</dt>
        <dd>{voted ? <strong>আগেই দেওয়া হয়েছে</strong> : "এখনো দেননি"}</dd>
      </dl>
    </aside>
  );
}
