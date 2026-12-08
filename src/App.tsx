import { useCallback, useState } from 'react';
import { SCENARIO_STAGES } from './data/gameData';
import { IntroSplash } from './components/IntroSplash/IntroSplash';
import { MarketTicker } from './components/MarketTicker/MarketTicker';
import { Navbar } from './components/Navbar/Navbar';
import { Hero } from './components/Hero/Hero';
import { ScenarioSimulator } from './components/ScenarioSimulator/ScenarioSimulator';
import { ArchipelagoMap } from './components/ArchipelagoMap/ArchipelagoMap'
import CompanyBoard from './components/CompanyBoard/CompanyBoard';
import { GameTables } from './components/GameTables/GameTables';
import { GameDynamics } from './components/GameDynamics/GameDynamics';
import { RegistrationModal } from './components/RegistrationModal/RegistrationModal';
import { Footer } from './components/Footer/Footer';

export function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [stageIndex, setStageIndex] = useState(0);
  const [registerOpen, setRegisterOpen] = useState(false);

  const activeStage = SCENARIO_STAGES[stageIndex];

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleReplayIntro = useCallback(() => {
    setShowIntro(true);
  }, []);

  return (
    <>
      {showIntro && <IntroSplash onComplete={handleIntroComplete} />}

      <MarketTicker stage={activeStage} />
      <Navbar
        onReplayIntro={handleReplayIntro}
        onOpenRegister={() => setRegisterOpen(true)}
      />

      <main>
        <Hero
          activeStage={activeStage}
          onOpenRegister={() => setRegisterOpen(true)}
        />
        <div className="hairline-divider" aria-hidden="true" />
        <ScenarioSimulator
          stageIndex={stageIndex}
          onSelectStage={setStageIndex}
        />
        <div className="hairline-divider" aria-hidden="true" />
        <ArchipelagoMap activeStage={activeStage} />
        <div className="hairline-divider" aria-hidden="true" />
        <CompanyBoard stage={activeStage} />
        <div className="hairline-divider" aria-hidden="true" />
        <GameTables />
        <div className="hairline-divider" aria-hidden="true" />
        <GameDynamics onOpenRegister={() => setRegisterOpen(true)} />
      </main>

      <Footer onReplayIntro={handleReplayIntro} />

      <RegistrationModal
        isOpen={registerOpen}
        onClose={() => setRegisterOpen(false)}
      />
    </>
  );
}

export default App;
