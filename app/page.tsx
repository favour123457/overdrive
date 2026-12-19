import { getBaseModels } from "@/lib/models";
import RaceApp from "./RaceApp";

export default function Home() {
  const models = getBaseModels();
  return <RaceApp availableModels={models} />;
}
