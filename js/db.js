const DB_NAME = 'bordbuch';
const DB_VERSION = 1;
let db;
let dbOpenPromise = null;

/*
  MIGRATIONSPFAD: Bei neuer DB_VERSION hier ergänzen:
  if (oldVersion < 2) { d.createObjectStore('...') }
  if (oldVersion < 3) { ... }
  Niemals bestehende Stores löschen – Datenverlust.
*/

const FEHLER_TEXTE = {
  dbNichtGeoeffnet: 'Die Datenbank konnte nicht gestartet werden. Tipp: Funktioniert nicht im privaten Modus – bitte normal öffnen. Sonst App neu laden.',
  dbBlockiert: 'Die App ist in einem anderen Tab offen. Bitte alle Tabs schliessen und neu starten.',
  dbPrivaterModus: 'Die App funktioniert nicht im privaten Modus. Bitte normal öffnen.',
  speichernFehlgeschlagen: 'Eintrag konnte nicht gespeichert werden. Bitte nochmals versuchen.',
  lesenFehlgeschlagen: 'Einträge konnten nicht geladen werden.',
  loeschenFehlgeschlagen: 'Eintrag konnte nicht gelöscht werden.',
  speicherVoll: 'Gerätespeicher voll. Bitte Speicherplatz freigeben und nochmals versuchen.'
};

function openDB() {
  if (db) return Promise.resolve(db);
  if (dbOpenPromise) return dbOpenPromise;

  dbOpenPromise = new Promise((resolve, reject) => {
    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (e) {
      dbOpenPromise = null;
      return reject(new Error(FEHLER_TEXTE.dbPrivaterModus));
    }

    req.onupgradeneeded = e => {
      const d = e.target.result;
      const oldVersion = e.oldVersion;
      if (oldVersion < 1) {
        d.createObjectStore('toerns', { keyPath: 'id' });
        const eintraege = d.createObjectStore('eintraege', { keyPath: 'id' });
        eintraege.createIndex('toernId', 'toernId', { unique: false });
        eintraege.createIndex('datum', 'datum', { unique: false });
        d.createObjectStore('sync_queue', { keyPath: 'id', autoIncrement: true });
      }
    };

    req.onsuccess = e => {
      db = e.target.result;
      db.onversionchange = () => {
        db.close();
        db = null;
        dbOpenPromise = null;
      };
      resolve(db);
    };

    req.onerror = () => {
      dbOpenPromise = null;
      reject(new Error(FEHLER_TEXTE.dbNichtGeoeffnet));
    };

    req.onblocked = () => {
      dbOpenPromise = null;
      reject(new Error(FEHLER_TEXTE.dbBlockiert));
    };
  });

  return dbOpenPromise;
}

async function dbPut(store, item) {
  const d = await openDB();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, 'readwrite');
    tx.objectStore(store).put(item);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(new Error(FEHLER_TEXTE.speichernFehlgeschlagen));
    tx.onabort = () => {
      const err = tx.error;
      if (err && err.name === 'QuotaExceededError') {
        reject(new Error(FEHLER_TEXTE.speicherVoll));
      } else {
        reject(new Error(FEHLER_TEXTE.speichernFehlgeschlagen));
      }
    };
  });
}

async function dbGetAll(store, indexName, query) {
  const d = await openDB();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, 'readonly');
    const os = tx.objectStore(store);
    const req = (indexName && query !== undefined)
      ? os.index(indexName).getAll(query)
      : os.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error(FEHLER_TEXTE.lesenFehlgeschlagen));
  });
}


function generateId(prefix) {
  const arr = new Uint32Array(2);
  crypto.getRandomValues(arr);
  return (prefix || 'id') + '_' + Date.now() + '_' + arr[0].toString(36) + arr[1].toString(36);
}
