import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/ibm-plex-mono/700.css';
import '@fontsource/ibm-plex-serif/400.css';
import '@fontsource/ibm-plex-serif/700.css';
import './styles.css';
import App from './App';

class Boundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (this.state.err) return (
      <div style={{ padding: 40, fontFamily: 'sans-serif' }}>
        <h2>Maaf, berlaku ralat pada skrin ini.</h2>
        <p style={{ color: '#5E5A52' }}>{String(this.state.err.message || this.state.err)}</p>
        <button onClick={() => { this.setState({ err: null }); window.location.hash = '/'; }}>Kembali ke Papan Pemuka</button>
      </div>
    );
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(<Boundary><App /></Boundary>);

// Pratonton A4: kecilkan secara automatik supaya muat dalam lajur (skrin sahaja; cetakan kekal saiz sebenar)
let fitQueued = false;
function fitPapers() {
  fitQueued = false;
  document.querySelectorAll('.paper').forEach((p) => {
    const a = p.querySelector(':scope > .print-area');
    if (!a) return;
    a.style.zoom = '';
    const avail = p.clientWidth - 40;
    const need = a.scrollWidth;
    if (need > avail && avail > 0) a.style.zoom = String(Math.max(0.35, avail / need));
  });
}
const queueFit = () => { if (!fitQueued) { fitQueued = true; requestAnimationFrame(fitPapers); } };
new MutationObserver(queueFit).observe(document.getElementById('root'), { childList: true, subtree: true });
window.addEventListener('resize', queueFit);
