import { getCandidateModels } from "@/lib/models";
import RaceApp from "./RaceApp";

export default function Home() {
  const models = getCandidateModels();
  return <RaceApp availableModels={models} />;
}
