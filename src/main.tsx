import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { rememberReturn } from './lib/returning';

// spiderleague.app/new is the link in the relaunch email. It opens the home page, counted as a visit from that email.
if (/^\/new\/?$/i.test(window.location.pathname)) {
  rememberReturn(new URLSearchParams(window.location.search).get("with"));
  window.history.replaceState(null, "", "/?utm_source=email&utm_medium=email&utm_campaign=relaunch_2027");
}

createRoot(document.getElementById("root")!).render(<App />);
