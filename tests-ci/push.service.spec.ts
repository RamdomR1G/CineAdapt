/**
 * Entrega 3 - PushService (suscripcion, zona horaria, permisos y errores). Servicios simulados, sin red.
 */
import { BehaviorSubject } from 'rxjs';
import { PushService } from '../src/app/services/push.service';

const fakeSub = (endpoint = 'https://push.ejemplo.test/1') => ({ endpoint, toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }) }) as any;

function crear(opts: { enabled?: boolean; sub?: any; perm?: string; logged?: boolean } = {}) {
  (globalThis as any).Notification = { permission: opts.perm ?? 'default' };
  const subject = new BehaviorSubject<any>(opts.sub ?? null);
  const sw: any = {
    isEnabled: opts.enabled ?? true,
    subscription: subject.asObservable(),
    requestSubscription: jest.fn(async () => { const s = fakeSub(); subject.next(s); return s; }),
    unsubscribe: jest.fn(async () => { subject.next(null); }),
  };
  const api: any = {
    getPushKey: jest.fn(async () => ({ publicKey: 'CLAVE-VAPID' })),
    pushSubscribe: jest.fn(async () => ({})),
    pushUnsubscribe: jest.fn(async () => ({})),
  };
  const geo: any = { readLocation: jest.fn(async () => ({ timeZone: 'America/Mexico_City', latitude: 20.58, longitude: -100.38 })) };
  const auth: any = { isLoggedIn: () => opts.logged ?? true };
  return { svc: new PushService(sw, api, geo, auth), sw, api, geo };
}

describe('PushService', () => {
  it('sin service worker (modo desarrollo o navegador sin soporte) el estado es unsupported', async () => {
    const { svc } = crear({ enabled: false });
    await svc.refresh(); expect(svc.state()).toBe('unsupported');
  });
  it('permiso bloqueado en el navegador -> estado denied', async () => {
    const { svc } = crear({ perm: 'denied' });
    await svc.refresh(); expect(svc.state()).toBe('denied');
  });
  it('sin suscripcion -> off; con suscripcion -> on', async () => {
    const a = crear(); await a.svc.refresh(); expect(a.svc.state()).toBe('off');
    const b = crear({ sub: fakeSub() }); await b.svc.refresh(); expect(b.svc.state()).toBe('on');
  });
  it('enable(): pide la clave al servidor, suscribe y registra la suscripcion con la zona horaria', async () => {
    const { svc, sw, api } = crear();
    await svc.enable();
    expect(sw.requestSubscription).toHaveBeenCalledWith({ serverPublicKey: 'CLAVE-VAPID' });
    expect(api.pushSubscribe).toHaveBeenCalledTimes(1);
    const [sub, tz] = api.pushSubscribe.mock.calls[0];
    expect(tz).toBe('America/Mexico_City');
    expect(sub.endpoint).toMatch(/^https:/);
    expect(svc.state()).toBe('on'); expect(svc.busy()).toBe(false);
  });
  it('PRIVACIDAD: al servidor solo viaja la suscripcion y la zona horaria, nunca latitud ni longitud', async () => {
    const { svc, api } = crear();
    await svc.enable();
    const enviado = JSON.stringify(api.pushSubscribe.mock.calls[0]);
    expect(enviado).not.toMatch(/20\.58|100\.38|latitude|longitude/i);
  });
  it('servidor sin VAPID configurado (503) -> estado unconfigured y no se suscribe', async () => {
    const { svc, sw, api } = crear(); api.getPushKey.mockRejectedValueOnce({ status: 503 });
    await svc.enable();
    expect(svc.state()).toBe('unconfigured'); expect(sw.requestSubscription).not.toHaveBeenCalled();
  });
  it('el usuario rechaza el permiso -> estado denied y mensaje', async () => {
    const { svc, sw } = crear(); sw.requestSubscription.mockImplementationOnce(async () => { (globalThis as any).Notification.permission = 'denied'; throw new Error('denied'); });
    await svc.enable();
    expect(svc.state()).toBe('denied'); expect(svc.message()).toMatch(/bloqueado/);
  });
  it('error de red al registrar la suscripcion -> mensaje de error y el boton queda libre', async () => {
    const { svc, api } = crear(); api.pushSubscribe.mockRejectedValueOnce({ status: 0 });
    await svc.enable();
    expect(svc.message()).toMatch(/No se pudieron activar/); expect(svc.busy()).toBe(false); expect(svc.state()).not.toBe('on');
  });
  it('enable() sin soporte no hace nada', async () => {
    const { svc, api } = crear({ enabled: false }); await svc.enable();
    expect(api.getPushKey).not.toHaveBeenCalled(); expect(svc.state()).toBe('unsupported');
  });
  it('disable(): da de baja en el servidor y en el navegador', async () => {
    const { svc, sw, api } = crear({ sub: fakeSub('https://push.ejemplo.test/9') });
    await svc.disable();
    expect(api.pushUnsubscribe).toHaveBeenCalledWith('https://push.ejemplo.test/9');
    expect(sw.unsubscribe).toHaveBeenCalled(); expect(svc.state()).toBe('off');
  });
  it('disable() sin suscripcion previa no falla', async () => {
    const { svc, api } = crear(); await svc.disable();
    expect(api.pushUnsubscribe).not.toHaveBeenCalled(); expect(svc.state()).toBe('off');
  });
  it('disable(): si el servidor no responde igual se desuscribe el navegador', async () => {
    const { svc, sw, api } = crear({ sub: fakeSub() }); api.pushUnsubscribe.mockRejectedValueOnce({ status: 0 });
    await svc.disable();
    expect(sw.unsubscribe).toHaveBeenCalled(); expect(svc.state()).toBe('off');
  });
  it('disable(): falla del navegador -> mensaje de error', async () => {
    const { svc, sw } = crear({ sub: fakeSub() }); sw.unsubscribe.mockRejectedValueOnce(new Error('x'));
    await svc.disable(); expect(svc.message()).toMatch(/No se pudieron desactivar/);
  });
  it('refresh() con sesion iniciada vuelve a enviar la zona horaria (si el usuario viajo)', async () => {
    const { svc, api, geo } = crear({ sub: fakeSub() }); geo.readLocation.mockResolvedValue({ timeZone: 'Asia/Tokyo' });
    await svc.refresh();
    expect(api.pushSubscribe.mock.calls[0][1]).toBe('Asia/Tokyo');
  });
  it('refresh() sin sesion no llama al servidor', async () => {
    const { svc, api } = crear({ sub: fakeSub(), logged: false }); await svc.refresh();
    expect(api.pushSubscribe).not.toHaveBeenCalled(); expect(svc.state()).toBe('on');
  });
  it('init() detecta el estado y vuelve a revisar al regresar a la app', async () => {
    const { svc } = crear(); await svc.init(); expect(svc.state()).toBe('off');
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
});
