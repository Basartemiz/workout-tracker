import { lazy, Suspense } from 'react'
import { NavLink, Route, Routes } from 'react-router'
import AnalysisPage from './pages/AnalysisPage'
import ProgramEditor from './pages/ProgramEditor'
import ReviewPage from './pages/ReviewPage'
import SessionPage from './pages/SessionPage'
import SettingsPage from './pages/SettingsPage'
import TrainingPage from './pages/TrainingPage'
import { useT } from './settings'

// The weight page includes the chart library, so it is loaded only when first opened.
const WeightPage = lazy(() => import('./pages/WeightPage'))

export default function App() {
  const t = useT()
  return (
    <>
      <Suspense>
        <main>
          <Routes>
            <Route path="/" element={<TrainingPage />} />
            <Route path="/program/:id" element={<ProgramEditor />} />
            <Route path="/session/:id" element={<SessionPage />} />
            <Route path="/review/:id" element={<ReviewPage />} />
            <Route path="/weight" element={<WeightPage />} />
            <Route path="/analysis" element={<AnalysisPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </Suspense>
      <nav className="tabbar">
        <NavLink to="/" end>
          <span>🏋️</span>
          {t('tabTraining')}
        </NavLink>
        <NavLink to="/weight">
          <span>⚖️</span>
          {t('tabWeight')}
        </NavLink>
        <NavLink to="/analysis">
          <span>📈</span>
          {t('tabAnalysis')}
        </NavLink>
        <NavLink to="/settings">
          <span>⚙️</span>
          {t('tabSettings')}
        </NavLink>
      </nav>
    </>
  )
}
