import { Component } from '@angular/core';
import { Location } from '@angular/common';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonButton } from '@ionic/angular/standalone';

/** Entrega 3 - aviso de privacidad: que se procesa en el dispositivo y que llega al servidor. */
@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonButton],
  template: `
  <ion-header><ion-toolbar>
    <ion-buttons slot="start"><ion-button (click)="back()">Atras</ion-button></ion-buttons>
    <ion-title>Aviso de privacidad</ion-title>
  </ion-toolbar></ion-header>
  <ion-content class="ion-padding">
    <div class="doc" id="privacy-text">
      <h2>Ubicacion (GPS)</h2>
      <p>CineAdapt lee tu ubicacion unicamente para conocer tu zona horaria y adaptar el tema de la app y la hora de los avisos. Las coordenadas se procesan solo en tu dispositivo: no se envian al servidor ni se almacenan en ninguna parte.</p>
      <h2>Dato que llega al servidor</h2>
      <p>El unico dato derivado del GPS que se envia es tu zona horaria en formato de texto, por ejemplo America/Mexico_City. No permite saber donde estas exactamente.</p>
      <h2>Notificaciones push</h2>
      <p>Si las activas, el navegador te pide permiso y el servidor guarda la direccion de entrega de tu navegador, sus llaves de cifrado y tu zona horaria, asociadas a tu cuenta. Se usan solo para avisarte de nuevas peliculas y episodios. Los avisos se entregan entre las 8:00 y las 22:00 de tu hora local; los que se generan fuera de ese horario esperan hasta las 8:00.</p>
      <h2>Datos de tu cuenta</h2>
      <p>Guardamos tu nombre, tu correo, tu contrasena cifrada, tu lista de pendientes, tus mensajes y tus reportes de soporte. No compartimos tus datos con terceros.</p>
      <h2>Tu control</h2>
      <p>Puedes desactivar las notificaciones en Perfil en cualquier momento; el servidor borra entonces tu suscripcion. Tambien puedes negar el permiso de ubicacion: la app usara la hora de tu dispositivo y seguira funcionando.</p>
    </div>
  </ion-content>`,
  styles: [`.doc{max-width:640px;margin:0 auto}h2{font-size:1.05rem;margin:18px 0 6px}p{line-height:1.5;margin:0 0 8px;opacity:.9}`],
})
export class PrivacyPage {
  constructor(private location: Location) {}
  back() { this.location.back(); }
}
