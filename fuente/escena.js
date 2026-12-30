// Logo de Codeva en metal, en vivo. Se arma al entrar, se gira con el dedo, revienta al tocarlo,
// se abre hacia la cámara al bajar y se vuelve a armar en el cierre.
// Compilar: ver README (esbuild junta three.js y deja escena.js en la raíz).
import {
    NeutralToneMapping, AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, Color, ExtrudeGeometry, Group, Mesh,
    MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, PointLight, Scene, Shape,
    Sprite, SpriteMaterial, SRGBColorSpace, Vector3, WebGLRenderer
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PIEZAS, CUADRO } from './logo.js';

const CORAL = 0xf56342;
const lienzo = document.getElementById('escena');
const portada = document.getElementById('portada');
const cierre = document.getElementById('cierre');
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const frena = (t) => 1 - Math.pow(1 - t, 4);

function estudio(renderer) {
    // Cuarto negro con luces largas: es lo que se refleja en el metal
    const s = new Scene();
    s.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: 0x646464, side: BackSide })));
    const luz = (x, y, z, w, h, fuerza, color = 0xffffff) => {
        const m = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza) }));
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        s.add(m);
    };
    luz(0, 8, 3, 12, 3, 9);
    luz(-8, 1, 4, 2.2, 11, 7);
    luz(8, 2, 2, 1.4, 12, 10);
    // De frente: franjas en diagonal, para que las caras planas también brillen
    luz(-1, 2.8, 9, 13, 2.6, 1.25);
    luz(1, 0.2, 9.4, 12, 1.4, 0.7);
    luz(3.4, -2.8, 9, 7, 0.9, 1.1);
    luz(0, -8, 2, 9, 2.5, 5, CORAL);
    luz(2, 0, -9, 14, 3, 3);
    const p = new PMREMGenerator(renderer);
    const t = p.fromScene(s, 0.09).texture;
    p.dispose();
    return t;
}

// Caras planas con su normal pura y cantos suaves. Si se promedian juntas (toCreasedNormals),
// la luz se parte en triángulos sobre las caras grandes.
// La cara se ilumina como si fuera apenas abombada: la normal cambia parejo con la posición, así el
// brillo corre en degradado por las cuatro piezas y nunca se nota la malla.
const COMBA = 0.26;
function normalesLimpias(geo, angulo = 0.75) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal, limite = Math.cos(angulo);
    const a = new Vector3(), b = new Vector3(), c = new Vector3();
    const caras = [], porPunto = new Map();
    const clave = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
        const v = b.sub(a).cross(c.sub(a)).clone();
        const cara = { v, u: v.clone().normalize() };
        cara.plana = Math.abs(cara.u.z) > 0.999;
        caras.push(cara);
        for (let k = 0; k < 3; k++) {
            const q = clave(i + k);
            if (!porPunto.has(q)) porPunto.set(q, []);
            porPunto.get(q).push(cara);
        }
    }
    const abombada = (i, z) => a.set(p.getX(i) * COMBA, p.getY(i) * COMBA, 1).multiplyScalar(Math.sign(z));
    for (let i = 0; i < p.count; i++) {
        const cara = caras[(i / 3) | 0];
        a.set(0, 0, 0);
        if (cara.plana) abombada(i, cara.u.z).normalize();
        else {
            const vecinas = porPunto.get(clave(i)).filter((o) => o.u.dot(cara.u) > limite);
            const plana = vecinas.find((o) => o.plana);
            if (plana) abombada(i, plana.u.z); // el canto nace con la misma luz que la cara: sin escalón
            else vecinas.forEach((o) => a.add(o.v));
            a.normalize();
        }
        n.setXYZ(i, a.x, a.y, a.z);
    }
    return g;
}

function resplandor() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,120,80,.75)');
    g.addColorStop(0.25, 'rgba(245,99,66,.28)');
    g.addColorStop(0.6, 'rgba(245,99,66,.06)');
    g.addColorStop(1, 'rgba(245,99,66,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
}

function iniciar() {
    const renderer = new WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    const escena = new Scene();
    escena.environment = estudio(renderer);
    const camara = new PerspectiveCamera(32, 1, 0.1, 60);
    camara.position.z = 9;

    const logo = new Group();
    escena.add(logo);
    const metal = new MeshStandardMaterial({ color: 0xf4f4f4, metalness: 1, roughness: 0.22 });

    // Cada pieza gira y vuela sobre su propio centro
    const piezas = PIEZAS.map((pts, i) => {
        const g0 = new ExtrudeGeometry(new Shape(pts.map(([x, y]) => ({ x, y }))), {
            depth: 0.26, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.022, bevelOffset: -0.022, bevelSegments: 6, curveSegments: 1
        });
        const g = normalesLimpias(g0);
        g.computeBoundingBox();
        const c = g.boundingBox.getCenter(new Vector3());
        g.translate(-c.x, -c.y, -c.z);
        const m = new Mesh(g, metal);
        const casa = new Vector3(c.x, c.y, 0);
        logo.add(m);
        const lado = casa.clone().normalize();
        return {
            m, casa,
            sale: new Vector3(lado.x * 1.5, lado.y * 1.7, 1.1 + (i % 2) * 1.3),
            giro: new Vector3(1.9 - i * 0.9, (i % 2 ? -1 : 1) * 2.3, 0.7 * (i - 1.5))
        };
    });

    // El cuadro coral es un cubo que nunca deja de girar: es la luz del logo
    let area = 0, cx = 0, cy = 0;
    CUADRO.forEach(([x, y], i) => {
        const [x2, y2] = CUADRO[(i + 1) % CUADRO.length];
        area += (x * y2 - x2 * y) / 2;
        cx += x / CUADRO.length; cy += y / CUADRO.length;
    });
    const xs = CUADRO.map((p) => p[0]), ys = CUADRO.map((p) => p[1]);
    cx = (Math.min(...xs) + Math.max(...xs)) / 2; cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const l = Math.sqrt(Math.abs(area)) * 0.94;
    const cubo = new Mesh(new RoundedBoxGeometry(l, l, l, 3, l * 0.07), new MeshStandardMaterial({
        color: CORAL, emissive: CORAL, emissiveIntensity: 0.42, roughness: 0.4, metalness: 0, envMapIntensity: 0.22
    }));
    const eje = new Group();
    eje.rotation.z = 0.585; // la inclinación que tiene en el logo
    eje.position.set(cx, cy, 0);
    eje.add(cubo);
    logo.add(eje);
    const foco = new PointLight(CORAL, 5, 4, 1.6);
    foco.position.set(cx, cy, -0.12);
    logo.add(foco);
    const halo = new Sprite(new SpriteMaterial({ map: resplandor(), blending: AdditiveBlending, depthWrite: false, transparent: true }));
    halo.position.set(cx, cy, -0.35);
    logo.add(halo);

    // ---------- Encuadre ----------
    let altoVista = 1, anchoVista = 1, escala = 1, W = 0, H = 0;
    function medir() {
        const w = lienzo.clientWidth, h = lienzo.clientHeight;
        if (w === W && h === H) return;
        W = w; H = h;
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camara.aspect = w / h;
        camara.updateProjectionMatrix();
        altoVista = 2 * Math.tan((camara.fov * Math.PI) / 360) * camara.position.z;
        anchoVista = altoVista * camara.aspect;
        escala = Math.min(anchoVista * 0.8, altoVista * 0.5) / 2;
    }

    // ---------- Dedo, mouse e inclinación del teléfono ----------
    let giroY = 0, giroX = 0, vel = 0, miraX = 0, miraY = 0, arrastra = false, px = 0, inicio = null, golpe = -1;
    const abajo = (e) => {
        if (e.target.closest('a, button')) return;
        arrastra = true; px = e.clientX; inicio = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const mueve = (e) => {
        if (e.pointerType === 'mouse') { miraX = (e.clientX / innerWidth - 0.5) * 2; miraY = (e.clientY / innerHeight - 0.5) * 2; }
        if (!arrastra) return;
        const d = (e.clientX - px) / Math.min(innerWidth, 700);
        px = e.clientX;
        giroY += d * 4.2; vel = d * 4.2;
    };
    const suelta = (e) => {
        if (!arrastra) return;
        arrastra = false;
        const corto = inicio && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 9 && performance.now() - inicio.t < 400;
        if (corto && e.type === 'pointerup' && (golpe < 0 || golpe > 0.8)) { golpe = 0; vel += 0.05; dispatchEvent(new Event('logo:toque')); }
    };
    if (!quieto) {
        [portada, cierre].forEach((s) => s.addEventListener('pointerdown', abajo));
        addEventListener('pointermove', mueve, { passive: true });
        addEventListener('pointerup', suelta);
        addEventListener('pointercancel', suelta);
        // En iPhone esto pide permiso con una ventana; ahí basta el dedo
        if (typeof DeviceOrientationEvent !== 'undefined' && !DeviceOrientationEvent.requestPermission) {
            let base = null;
            addEventListener('deviceorientation', (e) => {
                if (e.gamma == null) return;
                if (!base) base = { g: e.gamma, b: e.beta };
                base.g += (e.gamma - base.g) * 0.01; base.b += (e.beta - base.b) * 0.01;
                miraX = clamp((e.gamma - base.g) / 22, -1, 1); miraY = clamp((e.beta - base.b) / 22, -1, 1);
            });
        }
    }

    // ---------- Cuadro por cuadro ----------
    let antes = 0, reloj = 0, visible = true, pide = 0;
    function cuadro(ahora) {
        pide = 0;
        const dt = Math.min(0.05, (ahora - antes) / 1000 || 0.016);
        antes = ahora;
        medir();
        const alto = portada.offsetHeight;
        const baja = clamp(scrollY / alto, 0, 1.2);
        const r = cierre.getBoundingClientRect();
        const llega = clamp((innerHeight - r.top) / innerHeight - 0.25, 0, 0.75) / 0.75;
        const enCierre = r.top < innerHeight;
        visible = baja < 1.05 || enCierre;
        lienzo.classList.toggle('fuera', !visible);
        if (visible) {
            if (!quieto) reloj += dt;
            const entra = quieto ? 1 : frena(clamp((reloj - 0.15) / 1.5));
            if (golpe >= 0) { golpe += dt / 1.15; if (golpe > 1) golpe = -1; }
            const pum = golpe < 0 ? 0 : golpe < 0.22 ? frena(golpe / 0.22) : 1 - frena((golpe - 0.22) / 0.78);
            const abre = enCierre ? 1 - frena(llega) : Math.pow(baja, 1.7) * 2.4;
            const e = quieto ? 0 : Math.max((1 - entra) * 1.5, abre) + pum * 0.42;

            if (!arrastra) {
                giroY += vel; vel *= Math.pow(0.06, dt);
                const frente = Math.round(giroY / (Math.PI * 2)) * Math.PI * 2; // siempre regresa a verse de frente
                if (Math.abs(vel) < 0.03) giroY += (frente - giroY) * (1 - Math.pow(0.12, dt));
            }
            const vaiven = quieto ? 0 : Math.sin(reloj * 0.7) * 0.2;
            const suave = 1 - Math.pow(0.02, dt);
            giroX += (miraY * 0.28 - giroX) * suave;
            logo.userData.mx = (logo.userData.mx || 0) + (miraX * 0.45 - (logo.userData.mx || 0)) * suave;
            logo.rotation.set(giroX + (quieto ? 0 : Math.sin(reloj * 0.9) * 0.05), giroY + vaiven + logo.userData.mx - (1 - entra) * 2.4, 0);

            const ancho = W > H * 0.9;
            const yCentro = altoVista * (enCierre ? (ancho ? 0.23 : 0.17) : ancho ? 0.19 : 0.15);
            logo.position.y = yCentro + (enCierre ? -(r.top / innerHeight) * altoVista * 0.6 : baja * altoVista * 0.72);
            logo.scale.setScalar(escala * (enCierre ? (ancho ? 0.78 : 0.94) : 1));

            for (const p of piezas) {
                p.m.position.copy(p.casa).addScaledVector(p.sale, e);
                p.m.rotation.set(p.giro.x * e, p.giro.y * e, p.giro.z * e);
            }
            cubo.rotation.y = quieto ? 0 : reloj * 0.9 + e * 3;
            cubo.scale.setScalar(1 + pum * 0.5);
            const late = quieto ? 1 : 1 + Math.sin(reloj * 1.8) * 0.12 + pum * 1.6;
            foco.intensity = 5 * late;
            halo.scale.setScalar(1.7 * late);
            halo.material.opacity = 0.8 * entra;
            escena.environmentRotation.set(Math.sin(reloj * 0.5) * 0.12, Math.sin(reloj * 0.42) * 0.55, 0.25); // las luces recorren el metal
            renderer.render(escena, camara);
        }
        if (!quieto && !document.hidden && visible) pedir();
    }
    const pedir = () => { if (!pide) pide = requestAnimationFrame(cuadro); };
    addEventListener('scroll', pedir, { passive: true });
    addEventListener('resize', pedir);
    document.addEventListener('visibilitychange', () => { antes = performance.now(); pedir(); });
    lienzo.addEventListener('webglcontextlost', () => document.documentElement.classList.add('sin3d'));
    pedir();
}

try { iniciar(); } catch (e) { document.documentElement.classList.add('sin3d'); }
