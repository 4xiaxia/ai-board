import AppErrorBoundary from './components/common/AppErrorBoundary';
import WhiteboardPrototypePage from './pages/WhiteboardPrototypePage';

function App() {
  return (
    <AppErrorBoundary>
      <WhiteboardPrototypePage />
    </AppErrorBoundary>
  );
}

export default App;
