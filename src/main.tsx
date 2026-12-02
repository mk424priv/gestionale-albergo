import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import { applicaTema } from './lib/tema'
import { StrutturaProvider } from './store/struttura'
import { BookingsProvider } from './store/bookings'
import { TabelleProvider } from './store/tabelle'
import AppLayout from './layouts/AppLayout'
import CentroControllo from './pages/CentroControllo'
import Camere from './pages/Dashboard'
import Andamento from './pages/Andamento'
import Imposta from './pages/Imposta'
import Impostazioni from './pages/Impostazioni'
import Ristorante from './pages/Ristorante'
import Prenotazioni from './pages/albergo/Prenotazioni'
import Incassi from './pages/albergo/Incassi'
import Magazzino from './pages/albergo/Magazzino'
import CheckIn from './pages/albergo/CheckIn'
import Adempimenti from './pages/Adempimenti'
import Planning from './pages/Planning'
import Pulizie from './pages/Pulizie'
import Ospiti from './pages/Ospiti'
import Tariffe from './pages/Tariffe'
import Ricevute from './pages/Ricevute'
import Istat from './pages/Istat'

applicaTema()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <StrutturaProvider>
        <BookingsProvider>
          <TabelleProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<CentroControllo />} />
              <Route path="camere" element={<Camere />} />
              <Route path="andamento" element={<Andamento />} />
              <Route path="imposta" element={<Imposta />} />
              <Route path="planning" element={<Planning />} />
              <Route path="pulizie" element={<Pulizie />} />
              <Route path="ospiti" element={<Ospiti />} />
              <Route path="tariffe" element={<Tariffe />} />
              <Route path="ricevute" element={<Ricevute />} />
              <Route path="istat" element={<Istat />} />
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
    </BrowserRouter>
  </StrictMode>,
)
