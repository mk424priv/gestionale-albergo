import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import { AuthProvider, useAuth } from './store/auth'
import { StrutturaProvider } from './store/struttura'
import Login from './pages/Login'
import { BookingsProvider } from './store/bookings'
import { TabelleProvider } from './store/tabelle'
import AppLayout from './layouts/AppLayout'
import Dashboard from './pages/Dashboard'
import Impostazioni from './pages/Impostazioni'
import Ristorante from './pages/Ristorante'
import Prenotazioni from './pages/albergo/Prenotazioni'
import Incassi from './pages/albergo/Incassi'
import Magazzino from './pages/albergo/Magazzino'
import CheckIn from './pages/albergo/CheckIn'
import Adempimenti from './pages/Adempimenti'

function Gate({ children }: { children: React.ReactNode }) {
  const { stato, errore } = useAuth()
  if (stato === 'carico') return <p className="p-6 text-center text-slate-400">Carico…</p>
  if (stato === 'login') return <Login />
  if (stato === 'errore') return <p className="p-6 text-center text-red-600">Errore del server: {errore}</p>
  return <>{children}</>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
      <Gate>
      <StrutturaProvider>
        <BookingsProvider>
          <TabelleProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="albergo">
                <Route index element={<Navigate to="prenotazioni" replace />} />
                <Route path="prenotazioni" element={<Prenotazioni />} />
                <Route path="incassi" element={<Incassi />} />
                <Route path="magazzino" element={<Magazzino />} />
                <Route path="checkin/:id" element={<CheckIn />} />
              </Route>
              <Route path="adempimenti" element={<Adempimenti />} />
              <Route path="ristorante" element={<Ristorante />} />
              <Route path="impostazioni" element={<Impostazioni />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </TabelleProvider>
        </BookingsProvider>
      </StrutturaProvider>
      </Gate>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
