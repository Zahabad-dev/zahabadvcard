const CARD_URL = 'https://zahabad-codeva.vercel.app/';
const WEBSITE_URL = 'https://www.codevasoluciones.com';
const SHARE_TEXT = [
    'ERIK ZAHABAD',
    'Lic. en Negocios Internacionales',
    'Desarrollador de Software',
    '',
    'Teléfono: 775-164-1833',
    'Web: codevasoluciones.com'
].join('\n');

const $ = (id) => document.getElementById(id);

// ---------- Sonidos (sintetizados con Web Audio, sin archivos) ----------
const sfx = (() => {
    let ctx = null;
    let enabled = true;
    try { enabled = localStorage.getItem('sfx') !== 'off'; } catch (e) { /* sin storage */ }

    function ensure() {
        if (!enabled) return null;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!ctx) ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    }

    // Un tono corto con envolvente suave. Volumen muy bajo a propósito.
    function tone({ freq, to, dur = 0.09, type = 'sine', vol = 0.035, delay = 0 }) {
        const c = ensure();
        if (!c) return;
        const t = c.currentTime + delay;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(c.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
    }

    return {
        get enabled() { return enabled; },
        toggle() {
            enabled = !enabled;
            try { localStorage.setItem('sfx', enabled ? 'on' : 'off'); } catch (e) { /* sin storage */ }
            if (enabled) tone({ freq: 880, dur: 0.08 });
            return enabled;
        },
        tick()    { tone({ freq: 1400, to: 1000, dur: 0.045, type: 'triangle', vol: 0.025 }); },
        open()    { tone({ freq: 520, to: 780, dur: 0.12, vol: 0.03 }); },
        burst()   { tone({ freq: 170, to: 60, dur: 0.3, type: 'triangle', vol: 0.09 }); tone({ freq: 900, to: 1500, dur: 0.12, vol: 0.02, delay: 0.55 }); },
        close()   { tone({ freq: 700, to: 420, dur: 0.1, vol: 0.025 }); },
        success() {
            tone({ freq: 660, dur: 0.1, vol: 0.03 });
            tone({ freq: 990, dur: 0.16, vol: 0.03, delay: 0.09 });
        },
        error()   { tone({ freq: 300, to: 200, dur: 0.18, type: 'triangle', vol: 0.03 }); }
    };
})();

// ---------- Aviso ----------
let toastTimer = null;
function showNotification(message, kind) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    if (kind === 'error') sfx.error(); else if (kind === 'ok') sfx.success();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

// ---------- Sonido: botón y ticks ----------
const soundBtn = $('sound-btn');
function paintSound() {
    soundBtn.setAttribute('aria-pressed', String(sfx.enabled));
    soundBtn.setAttribute('aria-label', sfx.enabled ? 'Sonido activado' : 'Sonido desactivado');
}
paintSound();
soundBtn.addEventListener('click', () => { sfx.toggle(); paintSound(); });
document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-sfx="tick"], .pestanas button');
    if (el) sfx.tick();
});

// ---------- Guardar contacto (vCard) ----------
function saveContact() {
    const vCard = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'FN:Erik Zahabad',
        'N:Zahabad;Erik;;;',
        'ORG:Codeva',
        'TITLE:Lic. en Negocios Internacionales',
        'ROLE:Desarrollador de Software',
        'TEL;TYPE=CELL:+527751641833',
        'URL:' + WEBSITE_URL,
        'END:VCARD'
    ].join(String.fromCharCode(13, 10));

    const blob = new Blob([vCard], { type: 'text/vcard;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Erik_Zahabad.vcf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);

    showNotification('Contacto listo para guardar', 'ok');
}

// ---------- Compartir ----------
function copyToClipboard() {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
        showNotification('No se pudo copiar la información', 'error');
        return;
    }
    navigator.clipboard.writeText(SHARE_TEXT)
        .then(() => showNotification('Información copiada al portapapeles', 'ok'))
        .catch(() => showNotification('No se pudo copiar la información', 'error'));
}

function shareCard() {
    const shareData = { title: 'Tarjeta Digital - Zahabad', text: SHARE_TEXT, url: CARD_URL };
    if (navigator.share) {
        navigator.share(shareData)
            .then(() => showNotification('Compartido', 'ok'))
            .catch((error) => { if (error.name !== 'AbortError') copyToClipboard(); });
    } else {
        copyToClipboard();
    }
}

$('btn-save').addEventListener('click', saveContact);
$('btn-share').addEventListener('click', shareCard);

// ---------- Hoja del QR (códigos fijos en /qr: funcionan sin internet) ----------
const qrModes = {
    card: { img: 'qr/tarjeta.svg', title: 'Guarda mi contacto', alt: 'Código QR de mi tarjeta' },
    web: { img: 'qr/sitio.svg', title: 'Visita mi sitio web', alt: 'Código QR de mi sitio web' },
    portfolio: { img: 'qr/portafolio.svg', title: 'Mira mi portafolio', alt: 'Código QR de mi portafolio' }
};
const qrModal = $('qr-modal');
let lastFocus = null;

function setQrMode(mode) {
    for (const m of Object.keys(qrModes)) $('qr-tab-' + m).setAttribute('aria-selected', String(m === mode));
    $('qr-img').src = qrModes[mode].img;
    $('qr-img').alt = qrModes[mode].alt;
    $('qr-title').textContent = qrModes[mode].title;
}
function toggleBehind(off) {
    for (const el of document.querySelectorAll('.tope, main, .muelle')) el.inert = off;
}
function showQrModal() {
    lastFocus = document.activeElement;
    qrModal.hidden = false;
    toggleBehind(true);
    sfx.open();
    $('qr-close').focus({ preventScroll: true });
}
function hideQrModal() {
    qrModal.hidden = true;
    toggleBehind(false);
    sfx.close();
    if (lastFocus) lastFocus.focus({ preventScroll: true });
}
$('btn-qr').addEventListener('click', showQrModal);
$('qr-close').addEventListener('click', hideQrModal);
for (const m of Object.keys(qrModes)) $('qr-tab-' + m).addEventListener('click', () => setQrMode(m));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !qrModal.hidden) hideQrModal(); });

// ---------- Nombre: se estira a lo alto según el espacio que haya ----------
const nombre = document.querySelector('.nombre');
let anchoPrevio = 0;
function estirar() {
    if (window.innerWidth === anchoPrevio) return; // la barra del navegador cambia el alto al hacer scroll
    anchoPrevio = window.innerWidth;
    const letra = parseFloat(getComputedStyle(nombre).fontSize) * 0.86;
    const e = Math.min(2.5, Math.max(1, (window.innerHeight * 0.29) / letra));
    nombre.style.setProperty('--estira', e.toFixed(3));
}
estirar();
window.addEventListener('resize', estirar);

// ---------- Entradas al hacer scroll y videos solo cuando se ven ----------
if ('IntersectionObserver' in window) {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!quieto) {
        document.documentElement.classList.add('anima');
        const ver = new IntersectionObserver((es) => es.forEach((e) => {
            if (e.isIntersecting) { e.target.classList.add('ya'); ver.unobserve(e.target); }
        }), { threshold: 0.15 });
        document.querySelectorAll('.sube').forEach((el) => ver.observe(el));

        const videos = new IntersectionObserver((es) => es.forEach((e) => {
            if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause();
        }), { threshold: 0.5 });
        document.querySelectorAll('.carrete video').forEach((v) => videos.observe(v));
    }
}

// ---------- NFC (Web NFC, solo Android Chrome sobre HTTPS) ----------
const nfcBtn = $('nfc-btn');
if ('NDEFReader' in window && window.isSecureContext) {
    nfcBtn.hidden = false;
}

let nfcWriting = false;
let nfcAbortController = null;

async function writeNfcOnce() {
    if (nfcAbortController) nfcAbortController.abort();
    nfcAbortController = new AbortController();
    const timer = setTimeout(() => nfcAbortController.abort(), 20000);
    try {
        const ndef = new NDEFReader();
        await ndef.write(
            { records: [{ recordType: 'url', data: CARD_URL }] },
            { signal: nfcAbortController.signal }
        );
    } finally {
        clearTimeout(timer);
    }
}

async function shareViaNfc() {
    if (!('NDEFReader' in window)) {
        showNotification('NFC solo disponible en Android con Chrome', 'error');
        return;
    }
    if (nfcWriting) return;
    nfcWriting = true;
    nfcBtn.disabled = true;
    try {
        showNotification('Acerca un tag NFC y no lo muevas...');
        try {
            await writeNfcOnce();
        } catch (firstError) {
            // Errores de carrera del stack NFC de Android suelen resolverse con un reintento
            if (String(firstError.message).includes('cancelled') || firstError.name === 'NetworkError') {
                await writeNfcOnce();
            } else {
                throw firstError;
            }
        }
        showNotification('Tag NFC escrito', 'ok');
    } catch (error) {
        const msg = error.name === 'NotAllowedError'
            ? 'Permiso de NFC denegado'
            : error.name === 'AbortError'
                ? 'Tiempo agotado, vuelve a intentar'
                : 'No se pudo escribir el NFC: mantén el tag quieto y vuelve a intentar';
        showNotification(msg, 'error');
    } finally {
        nfcWriting = false;
        nfcBtn.disabled = false;
    }
}
nfcBtn.addEventListener('click', shareViaNfc);

// La escena 3D avisa cuando tocan el logo
window.addEventListener('logo:toque', () => { sfx.burst(); if (navigator.vibrate) navigator.vibrate(14); });

// ---------- Service Worker (PWA) ----------
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
}
