function isOnline() { return navigator.onLine; }

function updateOfflineBanner() {
  const banner = document.getElementById('offline-banner');
  if (!banner) return;
  const offline = !isOnline();
  banner.classList.toggle('sichtbar', offline);
  document.body.classList.toggle('hat-banner', offline);
}

window.addEventListener('online', updateOfflineBanner);
window.addEventListener('offline', updateOfflineBanner);
document.addEventListener('DOMContentLoaded', updateOfflineBanner);
