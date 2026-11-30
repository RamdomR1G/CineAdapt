// Capturas de las pantallas de CineAdapt para el documento final. Uso: node e2e-wb/capturas.mjs <carpeta-salida>
import { chromium } from 'playwright'; import fs from 'fs';
const APP = 'http://localhost:4300', API = 'http://localhost:4100/api', OUT = process.argv[2] || 'shots';
fs.mkdirSync(OUT, { recursive: true });
const login = async (email) => (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'clave1234' }) })).json();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
async function sesion(email, hora, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'es-MX', timezoneId: 'America/Mexico_City',
    geolocation: { latitude: 20.5888, longitude: -100.3899 }, permissions: ['geolocation', 'notifications'], ...extra });
  // El Chromium sin interfaz siempre responde 'denied'; un telefono nuevo responde 'default' (aun no se ha pedido permiso)
  await ctx.addInitScript(() => { Object.defineProperty(Notification, 'permission', { get: () => 'default' }); });
  await ctx.clock.install({ time: new Date(hora) });
  if (email) { const l = await login(email); await ctx.addInitScript(([t, u]) => { localStorage.setItem('cineadapt_token', t); localStorage.setItem('cineadapt_user', JSON.stringify(u)); }, [l.token, l.user]); }
  const p = await ctx.newPage(); return { ctx, p };
}
const DIA = '2026-11-24T16:00:00Z', TARDE = '2026-11-25T01:00:00Z', NOCHE = '2026-11-25T05:30:00Z';   // 10:00, 19:00 y 23:30 hora de Mexico
const foto = async (p, n) => { await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/${n}.png` }); console.log('ok', n); };
const ir = async (p, ruta, espera) => { await p.goto(APP + ruta); if (espera) await p.locator(espera).first().waitFor({ timeout: 15000 }); };

let { ctx, p } = await sesion(null, DIA);
await ir(p, '/login', 'ion-button'); await foto(p, '01_login');
await p.fill('ion-input[type=email] input', 'joshua@cineadapt.demo'); await p.fill('ion-input[type=password] input', 'clave1234'); await foto(p, '01b_login_lleno');
await ir(p, '/register', 'ion-button'); await foto(p, '02_registro');
await p.locator('ion-input').nth(0).locator('input').fill('Ana'); await p.locator('ion-input').nth(1).locator('input').fill('ana@correo'); await p.locator('ion-input').nth(2).locator('input').fill('1234567');
await p.locator('ion-button').first().click(); await p.waitForTimeout(400); await foto(p, '02b_registro_validacion');
await ir(p, '/privacy', '#privacy-text'); await foto(p, '13_privacidad'); await ctx.close();

for (const [hora, nom] of [[DIA, '03_inicio_dia'], [TARDE, '04_inicio_tarde'], [NOCHE, '05_inicio_noche']]) {
  ({ ctx, p } = await sesion('joshua@cineadapt.demo', hora)); await ir(p, '/tabs/home', 'app-movie-card'); await p.waitForTimeout(1500); await foto(p, nom); await ctx.close();
}
({ ctx, p } = await sesion('joshua@cineadapt.demo', DIA));
await ir(p, '/tabs/search', 'ion-searchbar'); await p.locator('ion-searchbar input').fill('dra'); await p.waitForTimeout(1200); await foto(p, '06_buscar');
await ir(p, '/detail/2', 'ion-content'); await p.waitForTimeout(1500); await foto(p, '07_detalle');
await ir(p, '/tabs/mylist', 'app-movie-card'); await foto(p, '08_milista');
await ir(p, '/tabs/profile', '#theme-segment'); await foto(p, '09_perfil');
await p.locator('#push-toggle').scrollIntoViewIfNeeded(); await foto(p, '10_perfil_notificaciones');
await p.locator('app-gps-card ion-list').scrollIntoViewIfNeeded(); await p.waitForTimeout(800); await foto(p, '11_perfil_gps');
await ir(p, '/support', 'ion-content'); await p.waitForTimeout(1200); await foto(p, '14_soporte_usuario');
await ir(p, '/messages', '#msg-list'); await p.waitForTimeout(800); await foto(p, '15_mensajes');
await ir(p, '/tabs/profile', '#theme-segment'); await p.locator('#theme-night').click(); await p.waitForTimeout(800); await foto(p, '12_tema_manual_noche');
await ctx.close();

({ ctx, p } = await sesion('admin@cineadapt.demo', DIA));
await ir(p, '/support', 'ion-content'); await p.waitForTimeout(1200); await foto(p, '16_soporte_admin');
await ir(p, '/tabs/profile', '#theme-segment'); await p.locator('#publish-link').scrollIntoViewIfNeeded(); await foto(p, '17_perfil_admin');
await ir(p, '/admin/publish', '#pub-title'); await p.locator('#pub-title input').fill('La Ultima Funcion'); await p.locator('#pub-desc textarea').fill('Un cine de barrio guarda su ultima noche de estreno.');
await p.locator('#pub-genre input').fill('Drama'); await p.locator('#pub-year input').fill('2026'); await foto(p, '18_admin_publicar_form');
await p.locator('#pub-send').click(); await p.locator('#pub-msg').waitFor(); await foto(p, '18b_admin_publicar_ok'); await ctx.close();
await browser.close();
