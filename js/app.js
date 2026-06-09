let APP;

document.addEventListener('DOMContentLoaded', async () => {
  APP = document.getElementById('app');
  if (!APP) { console.error('Kritisch: #app Element fehlt im HTML.'); return; }
  zeigeLaden();
  await initApp();
});

async function initApp() {
  registriereServiceWorker();

  try {
    await openDB();
  } catch (err) {
    zeigeKritischerFehler(err.message);
    return;
  }

  renderHome();
}

function registriereServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/bordbuch/sw.js').then(() => {
  }).catch(() => {
    zeigeSystemHinweis('Offline-Modus nicht verfügbar. App funktioniert nur mit Internet.');
  });
}

function zeigeLaden() {
  if (!APP) return;
  APP.innerHTML = '';
  const screen = document.createElement('div');
  screen.className = 'ladescreen';
  screen.setAttribute('aria-label', 'App wird geladen');
  const anker = document.createElement('div');
  anker.className = 'boat-icon';
  anker.textContent = '⚓';
  const text = document.createElement('p');
  text.className = 'lade-text';
  text.textContent = 'Wird geladen…';
  screen.appendChild(anker);
  screen.appendChild(text);
  APP.appendChild(screen);
}

function zeigeKritischerFehler(meldung) {
  if (!APP) return;
  APP.innerHTML = '';
  const screen = document.createElement('div');
  screen.className = 'fehler-screen';
  const titel = document.createElement('p');
  titel.className = 'fehler-titel';
  titel.textContent = 'App konnte nicht gestartet werden';
  const text = document.createElement('p');
  text.className = 'fehler-text';
  text.textContent = meldung;
  screen.appendChild(titel);
  screen.appendChild(text);
  APP.appendChild(screen);
}

function zeigeSystemHinweis(meldung) {
  const bestehend = document.getElementById('system-hinweis');
  if (bestehend) return;
  const hinweis = document.createElement('div');
  hinweis.id = 'system-hinweis';
  hinweis.className = 'system-hinweis';
  hinweis.setAttribute('role', 'alert');
  hinweis.textContent = meldung;
  document.body.insertBefore(hinweis, APP);
}

function renderHome() {
  if (!APP) return;
  APP.innerHTML = '';

  const heute = new Date().toLocaleDateString('de-CH', {
    weekday: 'long', day: 'numeric', month: 'long'
  });

  const home = document.createElement('div');
  home.className = 'home';

  const header = erstelleElement('div', 'home-header', [
    erstelleElement('div', 'boat-icon', '⚓'),
    erstelleElement('h1', null, 'Bordbuch'),
    erstelleElement('p', 'subtitle', 'Nachweis-App')
  ]);

  const datumSpan = erstelleElement('span', 'status-value', heute);
  const statusCard = erstelleElement('div', 'status-card', [
    erstelleElement('div', 'status-item', [
      erstelleElement('span', 'status-label', 'Aktiver Törn'),
      erstelleElement('span', 'status-value', 'Kein Törn aktiv')
    ]),
    erstelleElement('div', 'status-item', [
      erstelleElement('span', 'status-label', 'Heute'),
      datumSpan
    ])
  ]);

  const navButtons = [
    { id: 'btn-toern',      icon: '🚢', label: 'Törn eröffnen',   handler: zeigeNochNichtVerfuegbar },
    { id: 'btn-kontrolle',  icon: '✅', label: 'Tageskontrolle',   handler: zeigeNochNichtVerfuegbar },
    { id: 'btn-maengel',    icon: '🔧', label: 'Mängel',           handler: zeigeNochNichtVerfuegbar },
    { id: 'btn-checklisten',icon: '📋', label: 'Checklisten',      handler: zeigeNochNichtVerfuegbar },
    { id: 'btn-archiv',     icon: '📁', label: 'Archiv',           handler: zeigeNochNichtVerfuegbar },
    { id: 'btn-dbtest',     icon: '🗄️', label: 'DB-Test',          handler: dbTest }
  ];

  const grid = document.createElement('div');
  grid.className = 'nav-grid';
  navButtons.forEach(({ id, icon, label, handler }) => {
    const btn = document.createElement('button');
    btn.className = 'nav-btn';
    btn.id = id;
    btn.appendChild(erstelleElement('span', 'nav-icon', icon));
    btn.appendChild(erstelleElement('span', null, label));
    btn.addEventListener('click', handler);
    grid.appendChild(btn);
  });

  const statusAnzeige = document.createElement('p');
  statusAnzeige.id = 'status-anzeige';
  statusAnzeige.setAttribute('role', 'status');
  statusAnzeige.setAttribute('aria-live', 'polite');
  statusAnzeige.className = 'status-anzeige';

  home.appendChild(header);
  home.appendChild(statusCard);
  home.appendChild(grid);
  home.appendChild(statusAnzeige);
  APP.appendChild(home);
}

function erstelleElement(tag, className, inhalt) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (Array.isArray(inhalt)) {
    inhalt.forEach(kind => el.appendChild(
      typeof kind === 'string' ? document.createTextNode(kind) : kind
    ));
  } else if (inhalt instanceof Element) {
    el.appendChild(inhalt);
  } else if (inhalt !== undefined) {
    el.textContent = inhalt;
  }
  return el;
}

function zeigeStatusMeldung(text, typ) {
  const el = document.getElementById('status-anzeige');
  if (!el) return;
  el.className = 'status-anzeige status-anzeige--' + (typ || 'info');
  el.textContent = text;
}

function zeigeNochNichtVerfuegbar() {
  zeigeStatusMeldung('Dieser Bereich wird in einem späteren Baustein gebaut.', 'info');
}

async function dbTest() {
  const btn = document.getElementById('btn-dbtest');
  if (btn) btn.disabled = true;

  try {
    const testEintrag = {
      id: generateId('test'),
      toernId: '__test__',
      datum: new Date().toISOString(),
      inhalt: 'Grundgerüst-Test',
      istTest: true
    };
    await dbPut('eintraege', testEintrag);
    const alle = await dbGetAll('eintraege', 'toernId', '__test__');
    zeigeStatusMeldung('✓ Datenbank funktioniert – ' + alle.length + ' Test-Eintrag/Einträge gespeichert', 'erfolg');
  } catch (err) {
    zeigeStatusMeldung('✗ ' + err.message, 'fehler');
  } finally {
    if (btn) btn.disabled = false;
  }
}
