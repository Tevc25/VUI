import { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './css/globals.css'
import App from './App.tsx'
import Spinner from './views/spinner/Spinner.tsx'
import { initClarity } from './utils/clarity'
import { initAbTest } from './utils/abTest'

initClarity()
initAbTest()

createRoot(document.getElementById('root')!).render(
<Suspense fallback={<Spinner />}>
        <App />
    </Suspense>
    ,
)
