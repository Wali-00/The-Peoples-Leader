import { useUi } from "./ui/uiStore";
import { LoadingScreen } from "./ui/screens/LoadingScreen";
import { MainMenu } from "./ui/screens/MainMenu";
import { CinematicScreen } from "./ui/screens/CinematicScreen";
import { GameView } from "./ui/screens/GameView";
import { VillageView } from "./ui/screens/VillageView";
import { GoodbyeScreen } from "./ui/screens/ExitConfirm";
import "./ui/menu.css";

/** Picks which screen to show: loading → menu → film → fight → films → village. */
export default function App() {
  const screen = useUi((s) => s.screen);
  const pendingSave = useUi((s) => s.pendingSave);
  if (screen === "loading") return <LoadingScreen />;
  if (screen === "menu") return <MainMenu />;
  if (screen === "cinematic") return <CinematicScreen />;
  if (screen === "exit") return <GoodbyeScreen />;
  if (screen === "village")
    return <VillageView key={pendingSave?.id ?? "village"} />;
  // key: loading a different save restarts the game view cleanly
  return <GameView key={pendingSave?.id ?? "new"} />;
}
