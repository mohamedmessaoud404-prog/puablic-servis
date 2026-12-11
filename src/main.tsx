import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import '@/i18n';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
