import { createRoot } from 'react-dom/client';
import { AlchemyLab } from './AlchemyLab';
import './lab.css';

const host = document.getElementById('alchemy-lab-root');
if (host) createRoot(host).render(<AlchemyLab />);
