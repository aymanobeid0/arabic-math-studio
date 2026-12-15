import React from 'react';
import { A4Paper } from './components/editor/A4Paper';
import { GeometryEditorModal } from './components/geometry/GeometryEditorModal';
import { MenuBar } from './components/layout/MenuBar';
import { Sidebar } from './components/layout/Sidebar';
import { TopToolbar } from './components/layout/TopToolbar';
import { UpdateBanner } from './components/layout/UpdateBanner';
import { GlobalEquationModal } from './components/math/GlobalEquationModal';

export const App: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100 lg:h-screen lg:overflow-hidden">
      <UpdateBanner />
      <MenuBar />
      <TopToolbar />
      <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
        <Sidebar />
        <A4Paper />
      </div>
      <GeometryEditorModal />
      <GlobalEquationModal />
    </div>
  );
};

export default App;
