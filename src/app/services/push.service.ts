import { Injectable, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { GeoService } from './geo.service';
import { AuthService } from './auth.service';

export type PushState = 'unsupported' | 'off' | 'on' | 'denied' | 'unconfigured';

/**
 * Entrega 3 - notificaciones push.
 * Usa Web Push con el service worker de Angular (SwPush). Al activarlas se pide el permiso, se obtiene la
 * suscripcion del navegador y se registra en el backend junto con la ZONA HORARIA (texto). Las coordenadas del GPS
 * nunca salen del dispositivo.
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  readonly state = signal<PushState>('off');
  readonly busy = signal(false);
  readonly message = signal('');

  constructor(private sw: SwPush, private api: ApiService, private geo: GeoService, private auth: AuthService) {}

  get supported(): boolean { return this.sw.isEnabled && typeof Notification !== 'undefined'; }

  /** Al abrir la app: detecta el estado y, si ya esta suscrito, actualiza la zona horaria en el servidor. */
  async init(): Promise<void> {
    await this.refresh();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.refresh(); });
    }
  }

  async refresh(): Promise<void> {
    if (!this.supported) { this.state.set('unsupported'); return; }
    if (Notification.permission === 'denied') { this.state.set('denied'); return; }
    const sub = await firstValueFrom(this.sw.subscription);
    this.state.set(sub ? 'on' : 'off');
    if (sub && this.auth.isLoggedIn()) await this.syncTimezone(sub).catch(() => {});
  }

  async enable(): Promise<void> {
    if (!this.supported) { this.state.set('unsupported'); return; }
    this.busy.set(true); this.message.set('');
    try {
      let key: string;
      try { key = (await this.api.getPushKey()).publicKey; }
      catch { this.state.set('unconfigured'); this.message.set('El servidor aun no tiene activadas las notificaciones.'); return; }
      const sub = await this.sw.requestSubscription({ serverPublicKey: key });
      await this.syncTimezone(sub);
      this.state.set('on'); this.message.set('Notificaciones activadas.');
    } catch (e: any) {
      if (typeof Notification !== 'undefined' && Notification.permission === 'denied') { this.state.set('denied'); this.message.set('El permiso de notificaciones fue bloqueado en el navegador.'); }
      else this.message.set('No se pudieron activar las notificaciones.');
    } finally { this.busy.set(false); }
  }

  async disable(): Promise<void> {
    this.busy.set(true); this.message.set('');
    try {
      const sub = await firstValueFrom(this.sw.subscription);
      if (sub) { await this.api.pushUnsubscribe(sub.endpoint).catch(() => {}); await this.sw.unsubscribe(); }
      this.state.set('off'); this.message.set('Notificaciones desactivadas.');
    } catch { this.message.set('No se pudieron desactivar las notificaciones.'); }
    finally { this.busy.set(false); }
  }

  /** Envia al servidor la suscripcion y la zona horaria actual (America/Mexico_City, etc.), nunca latitud ni longitud. */
  private async syncTimezone(sub: PushSubscription): Promise<void> {
    const tz = (await this.geo.readLocation()).timeZone;
    await this.api.pushSubscribe(sub.toJSON(), tz);
  }
}
