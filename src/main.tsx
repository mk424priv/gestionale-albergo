import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import { BookingsProvider } from './store/bookings'
import Home from './pages/Home'
import Ristorante from './pages/Ristorante'
import AlbergoLayout from './layouts/AlbergoLayout'
import Prenotazioni from './pages/albergo/Prenotazioni'
import Incassi from './pages/albergo/Incassi'
import Magazzino from './pages/albergo/Magazzino'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <BookingsProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/ristorante" element={<Ristorante />} />
        <Route path="/albergo" element={<AlbergoLayout />}>
          <Route index element={<Navigate to="prenotazioni" replace />} />
          <Route path="prenotazioni" element={<Prenotazioni />} />
          <Route path="incassi" element={<Incassi />} />
          <Route path="magazzino" element={<Magazzino />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </BookingsProvider>
    </BrowserRouter>
  </StrictMode>,
)
