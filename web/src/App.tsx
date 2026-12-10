import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import Buy from './pages/Buy'

const Pay = lazy(() => import('./pages/Pay'))
const Orders = lazy(() => import('./pages/Orders'))
const Terms = lazy(() => import('./pages/Terms'))

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: true, retry: 1 } } })

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className="flex min-h-dvh flex-col">
          <Navbar />
          <main className="flex-1">
            <Suspense fallback={<div className="p-8"><span className="loading loading-dots" /></div>}>
              <Routes>
                <Route path="/" element={<Buy />} />
                <Route path="/pay/:ref" element={<Pay />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="*" element={<Buy />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
