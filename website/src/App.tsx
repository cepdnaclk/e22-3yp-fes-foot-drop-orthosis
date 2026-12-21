import React from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ProblemSection } from './components/ProblemSection';
import { GaitScene3D } from './components/GaitScene3D';
import { ArchitectureExplorer } from './components/ArchitectureExplorer';
import { WaveformLab } from './components/WaveformLab';
import { SafetyMatrix } from './components/SafetyMatrix';
import { BudgetSection } from './components/BudgetSection';
import { TeamSection } from './components/TeamSection';

export const App: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <ProblemSection />
        <GaitScene3D />
        <ArchitectureExplorer />
        <WaveformLab />
        <SafetyMatrix />
        <BudgetSection />
        <TeamSection />
      </main>
    </div>
  );
};

export default App;
