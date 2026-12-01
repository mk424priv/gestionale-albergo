import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import { AuthProvider } from './store/auth'
import { StrutturaProvider } from './store/struttura'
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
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
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
