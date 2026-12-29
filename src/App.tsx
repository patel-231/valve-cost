import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { Shell } from './components/Shell.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { RawMaterialsPage } from './pages/RawMaterialsPage.tsx';
import { ComponentsPage } from './pages/ComponentsPage.tsx';
import { ValvesPage } from './pages/ValvesPage.tsx';
import { ComponentCostPage } from './pages/ComponentCostPage.tsx';
import { ProductionPage } from './pages/ProductionPage.tsx';
import { MonthlyExpensesPage } from './pages/MonthlyExpensesPage.tsx';
import { MonthlySummaryPage } from './pages/MonthlySummaryPage.tsx';
import { ScrapPage } from './pages/ScrapPage.tsx';
import { PackagingPage } from './pages/PackagingPage.tsx';
import { TransportPage } from './pages/TransportPage.tsx';
import { FinalCostingPage } from './pages/FinalCostingPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

function WorkspaceRouter() {
  const { authReady, user, activeModule } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f7f8fa] flex items-center justify-center">
        <div className="text-sm text-neutral-500">Loading ValveCost Register...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const renderPage = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardPage />;
      case 'materials':
        return <RawMaterialsPage />;
      case 'components':
        return <ComponentsPage />;
      case 'valves':
        return <ValvesPage />;
      case 'component-cost':
        return <ComponentCostPage />;
      case 'production':
        return <ProductionPage />;
      case 'expenses':
        return <MonthlyExpensesPage />;
      case 'summary':
        return <MonthlySummaryPage />;
      case 'scrap':
        return <ScrapPage />;
      case 'packaging':
        return <PackagingPage />;
      case 'transport':
        return <TransportPage />;
      case 'costing':
        return <FinalCostingPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <Shell>{renderPage()}</Shell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
