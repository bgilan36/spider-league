import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { rememberReturn } from './lib/returning';

// The relaunch email links to spiderleague.app/?back=google (or however they joined). That opens the home page, counted as a visit from that email.
// The first test copies linked to /new, which still works.
const asked = new URLSearchParams(window.location.search), { pathname } = window.location;
if (/^\/new\/?$/i.test(pathname) || (pathname === "/" && asked.has("back"))) {
  rememberReturn(asked.get("back") ?? asked.get("with"));
  window.history.replaceState(null, "", "/?utm_source=email&utm_medium=email&utm_campaign=relaunch_2027");
}

createRoot(document.getElementById("root")!).render(<App />);
