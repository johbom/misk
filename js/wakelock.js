// Håll skärmen tänd (Screen Wake Lock). Skärmen går inte i vila medan appen är öppen och startad – viktigt när man
// spelar med ögon, kontakt eller ansikte och inte rör skärmen på länge. Släpps när appen döljs (webbläsaren gör det
// själv) och tas om när den syns igen. Går att stänga av under Inställningar → Visning → Skärm.

const wake = { lock: null, want: false };

const wakeSupported = () => 'wakeLock' in navigator && typeof navigator.wakeLock.request === 'function';

async function wakeAcquire() {
  if (!wakeSupported() || wake.lock || document.hidden) return;
  try {
    wake.lock = await navigator.wakeLock.request('screen');
    wake.lock.addEventListener?.('release', () => { wake.lock = null; });
  } catch { wake.lock = null; /* nekades (t.ex. batterisparläge) – appen fungerar ändå */ }
}

function wakeRelease() {
  const l = wake.lock;
  wake.lock = null;
  try { l?.release?.(); } catch { /* redan släppt */ }
}

// Ska skärmen hållas tänd just nu? Val påslaget, och appen är startad (startrutan borta)
function wakeSync() {
  const started = $('start-overlay')?.classList.contains('hidden');
  wake.want = !!ui.keepAwake.checked && !!started;
  if (wake.want) wakeAcquire(); else wakeRelease();
}

function setupWakeLock() {
  if (!wakeSupported()) {
    ui.keepAwake.disabled = true;
    $('keep-awake-note').hidden = false;
    return;
  }
  ui.keepAwake.addEventListener('change', wakeSync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeSync(); });
  // Startrutan försvinner när man väljer var man vill börja
  const overlay = $('start-overlay');
  if (overlay) new MutationObserver(wakeSync).observe(overlay, { attributes: true, attributeFilter: ['class'] });
  wakeSync();
}
