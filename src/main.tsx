import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import { applicaTema } from './lib/tema'
import { StrutturaProvider } from './store/struttura'
import { BookingsProvider } from './store/bookings'
import { TabelleProvider } from './store/tabelle'
import AppLayout from './layouts/AppLayout'
import CentroControllo from './pages/CentroControllo'
import Camere from './pages/Dashboard'
import Finanza from './pages/Finanza'
import Imposta from './pages/Imposta'
import Impostazioni from './pages/Impostazioni'
import Ristorante from './pages/Ristorante'
import Prenotazioni from './pages/albergo/Prenotazioni'
import Magazzino from './pages/albergo/Magazzino'
import CheckIn from './pages/albergo/CheckIn'
import Adempimenti from './pages/Adempimenti'
import Pulizie from './pages/Pulizie'
import Ospiti from './pages/Ospiti'
import Tariffe from './pages/Tariffe'
import Ricevute from './pages/Ricevute'
import Istat from './pages/Istat'

applicaTema()

// L'anteprima da approvare gira come pagina statica: usa gli indirizzi con #.
const Router = import.meta.env.VITE_ANTEPRIMA ? HashRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <StrutturaProvider>
        <BookingsProvider>
          <TabelleProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<CentroControllo />} />
              <Route path="camere" element={<Camere />} />
              <Route path="finanza" element={<Finanza />} />
              {/* Indirizzi vecchi: portano al modulo che ora li contiene. */}
              <Route path="andamento" element={<Navigate to="/finanza" replace />} />
              <Route path="imposta" element={<Imposta />} />
              <Route path="planning" element={<Navigate to="/camere?vista=planning" replace />} />
              <Route path="pulizie" element={<Pulizie />} />
              <Route path="ospiti" element={<Ospiti />} />
              <Route path="tariffe" element={<Tariffe />} />
              <Route path="ricevute" element={<Ricevute />} />
              <Route path="istat" element={<Istat />} />
              <Route path="albergo">
                <Route index element={<Navigate to="prenotazioni" replace />} />
                <Route path="prenotazioni" element={<Prenotazioni />} />
                <Route path="incassi" element={<Navigate to="/finanza" replace />} />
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
    </Router>
  </StrictMode>,
)
