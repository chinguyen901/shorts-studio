import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { Toaster } from 'sonner'
import App from './App'
import './index.css'

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 1500, refetchOnWindowFocus: true } } })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <TooltipProvider>
        {/* hash routes (#/p/slug) work behind server.py and on Vercel without server-side fallbacks, and keep old links */}
        <HashRouter><App /></HashRouter>
        <Toaster position="bottom-right" richColors closeButton theme="system" />
      </TooltipProvider>
    </QueryClientProvider>
  </React.StrictMode>,
)
