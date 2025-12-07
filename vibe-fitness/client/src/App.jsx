import { useState } from 'react'
import Dashboard from './components/Dashboard'
import WorkoutPlayer from './components/WorkoutPlayer'
import Navigation from './components/Navigation'
import Progress from './components/Progress'
import Settings from './components/Settings'
import './styles/main.css'

function App() {
  const [currentView, setCurrentView] = useState('dashboard') // dashboard, progress, settings, workout
  const [activeWorkout, setActiveWorkout] = useState(null)

  const handleStartWorkout = (workout) => {
    setActiveWorkout(workout)
    setCurrentView('workout')
  }

  const handleFinishWorkout = () => {
    // Clear dashboard cache so it reloads with completed status
    localStorage.removeItem('vibe_dashboard_cache');
    setActiveWorkout(null);
    setCurrentView('dashboard');
  }

  return (
    <div className="app-container">
      {currentView === 'workout' ? (
        <WorkoutPlayer
          workout={activeWorkout}
          onFinish={handleFinishWorkout}
          onBack={() => setCurrentView('dashboard')}
        />
      ) : (
        <>
          <div style={{ paddingBottom: '100px' }}>
            {currentView === 'dashboard' && (
              <Dashboard onStartWorkout={handleStartWorkout} />
            )}
            {currentView === 'progress' && (
              <Progress />
            )}
            {currentView === 'settings' && (
              <Settings />
            )}
          </div>
          <Navigation activeTab={currentView} onTabChange={setCurrentView} />
        </>
      )}
    </div>
  )
}

export default App
