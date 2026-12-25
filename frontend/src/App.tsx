import { useUi } from "./ui/uiStore";
import { LoadingScreen } from "./ui/screens/LoadingScreen";
import { MainMenu } from "./ui/screens/MainMenu";
import { CinematicScreen } from "./ui/screens/CinematicScreen";
import { GameView } from "./ui/screens/GameView";
import { VillageView } from "./ui/screens/VillageView";
import { GoodbyeScreen } from "./ui/screens/ExitConfirm";
import { Rescue } from "./ui/screens/Rescue";
import "./ui/menu.css";

/** Picks which screen to show: loading → menu → film → fight → films → village. */
function Screens() {
  const screen = useUi((s) => s.screen);
  const start = useUi((s) => s.start);
  if (screen === "loading") return <LoadingScreen />;
  if (screen === "menu") return <MainMenu />;
  if (screen === "cinematic") return <CinematicScreen />;
  if (screen === "exit") return <GoodbyeScreen />;
  // key: loading a save starts the game view afresh, also when it is the same save again
  if (screen === "village") return <VillageView key={start} />;
  return <GameView key={start} />;
}

export default function App() {
  return (
    <Rescue>
      <Screens />
    </Rescue>
  );
}
