import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import './styles/base.css'
import App from './App'
const client = new QueryClient({ defaultOptions: { queries: { retry: false, networkMode: 'always' } } })
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <App />
    <Toaster theme="dark" closeButton />
  </QueryClientProvider>,
)
