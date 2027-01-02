import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { startInstalledApp } from './utils/installApp'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'

startInstalledApp()

// A data router is required for useBlocker, which also intercepts the browser Back/Forward buttons.
const router = createBrowserRouter([{ path: '*', element: <App /> }])

ReactDOM.createRoot(document.getElementById('root')).render(
  <RouterProvider router={router} />,
)
