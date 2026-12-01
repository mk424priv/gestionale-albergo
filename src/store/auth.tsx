import { createContext, useContext, type ReactNode } from 'react'

// Accesso disattivato per ora: l'app lavora in "modalità locale" (dati sul
// dispositivo), senza login. Il codice di login con Supabase è nella storia git
// (commit "Collega l'app a Supabase") e si reinserisce a fine sviluppo: basta
// ripristinare qui `modo: 'server'`, la pagina Login e il Gate in main.tsx.

interface AuthContextValue {
  modo: 'locale' | 'server'
  stato: 'pronto'
  email?: string
  strutturaId?: string
  signOut: () => Promise<void>
}

const VALORE: AuthContextValue = { modo: 'locale', stato: 'pronto', signOut: async () => {} }
const AuthContext = createContext<AuthContextValue>(VALORE)

export function AuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={VALORE}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext)
}
