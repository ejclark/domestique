import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './parts/choice-group.js';
import './parts/on-off.js';
function App() {
  const [days, setDays] = useState('3'), [on, setOn] = useState(false), [more, setMore] = useState(false);
  window.__react = { days, on, more, setMore, setDays, setOn };
  return (<><h2 id="d">Days a week</h2>
    <choice-group labelledby="d" value={days} onpick={(e) => setDays(e.detail)} options={JSON.stringify(['2', '3', '4', ...(more ? ['5'] : [])].map((n) => [n, `${n} days`]))}></choice-group>
    <on-off label={more ? 'Supersets, renamed' : 'Supersets'} value={on} onpick={(e) => setOn(e.detail)} /></>);
}
createRoot(document.getElementById('root')).render(<App />);
