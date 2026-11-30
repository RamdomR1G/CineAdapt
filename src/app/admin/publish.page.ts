import { Component, signal } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton, IonList, IonItem, IonNote, IonInput, IonTextarea, IonSelect, IonSelectOption, IonButton, IonListHeader, IonLabel } from '@ionic/angular/standalone';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';

/** Entrega 3 - el administrador publica contenido; al publicar, el servidor avisa por push a los usuarios suscritos. */
@Component({
  selector: 'app-publish',
  standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton, IonList, IonItem, IonNote, IonInput, IonTextarea, IonSelect, IonSelectOption, IonButton, IonListHeader, IonLabel],
  template: `
  <ion-header><ion-toolbar>
    <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/profile" text="Atras"></ion-back-button></ion-buttons>
    <ion-title>Publicar contenido</ion-title>
  </ion-toolbar></ion-header>
  <ion-content>
    @if (!auth.user()?.isAdmin) { <ion-list [inset]="true"><ion-item lines="none"><ion-note id="pub-denied">Solo el administrador puede publicar contenido.</ion-note></ion-item></ion-list> }
    @else {
      <ion-list [inset]="true">
        <ion-list-header><ion-label>Nuevo titulo</ion-label></ion-list-header>
        <ion-item><ion-input id="pub-title" label="Titulo" labelPlacement="stacked" maxlength="200" [value]="title()" (ionInput)="title.set($any($event.target).value)"></ion-input></ion-item>
        <ion-item><ion-textarea id="pub-desc" label="Descripcion" labelPlacement="stacked" [autoGrow]="true" [value]="desc()" (ionInput)="desc.set($any($event.target).value)"></ion-textarea></ion-item>
        <ion-item>
          <ion-select id="pub-type" label="Tipo" labelPlacement="stacked" [value]="type()" (ionChange)="type.set($event.detail.value)">
            <ion-select-option value="movie">Pelicula</ion-select-option><ion-select-option value="series">Serie</ion-select-option>
          </ion-select>
        </ion-item>
        <ion-item><ion-input id="pub-genre" label="Genero" labelPlacement="stacked" maxlength="100" [value]="genre()" (ionInput)="genre.set($any($event.target).value)"></ion-input></ion-item>
        <ion-item><ion-input id="pub-year" label="Anio de estreno" labelPlacement="stacked" type="number" [value]="year()" (ionInput)="year.set($any($event.target).value)"></ion-input></ion-item>
        <ion-item>
          <ion-select id="pub-status" label="Estado" labelPlacement="stacked" [value]="status()" (ionChange)="status.set($event.detail.value)">
            <ion-select-option value="published">Publicado (avisa a los usuarios)</ion-select-option><ion-select-option value="draft">Borrador</ion-select-option>
          </ion-select>
        </ion-item>
        <ion-item lines="none"><input id="pub-poster" type="file" accept="image/*" (change)="poster = $any($event.target).files?.[0] ?? null" /></ion-item>
        <ion-item lines="none"><ion-button id="pub-send" (click)="submit()" [disabled]="busy()">Guardar</ion-button></ion-item>
        @if (msg()) { <ion-item lines="none"><ion-note id="pub-msg" [color]="ok() ? 'success' : 'danger'">{{ msg() }}</ion-note></ion-item> }
      </ion-list>
    }
  </ion-content>`,
})
export class PublishPage {
  title = signal(''); desc = signal(''); type = signal<'movie' | 'series'>('movie'); genre = signal(''); year = signal(''); status = signal<'published' | 'draft'>('published');
  msg = signal(''); ok = signal(false); busy = signal(false);
  poster: File | null = null;
  constructor(private api: ApiService, public auth: AuthService) {}

  /** Texto del primer error de validacion, o null si los datos son correctos. */
  validar(): string | null {
    if (!this.title().trim() || !this.desc().trim()) return 'El titulo y la descripcion son obligatorios.';
    const y = this.year().toString().trim();
    if (y && (!/^\d{4}$/.test(y) || Number(y) < 1888 || Number(y) > new Date().getFullYear() + 5)) return 'El anio debe tener 4 digitos y ser realista.';
    return null;
  }

  async submit() {
    const error = this.validar();
    if (error) { this.ok.set(false); this.msg.set(error); return; }
    this.busy.set(true); this.msg.set('');
    try {
      const fd = new FormData();
      fd.append('title', this.title().trim()); fd.append('description', this.desc().trim()); fd.append('type', this.type());
      fd.append('status', this.status());
      if (this.genre().trim()) fd.append('genre', this.genre().trim());
      if (this.year().toString().trim()) fd.append('release_year', this.year().toString().trim());
      if (this.poster) fd.append('poster', this.poster);
      await this.api.createContent(fd);
      this.ok.set(true);
      this.msg.set(this.status() === 'published' ? 'Titulo publicado. Los usuarios suscritos recibiran el aviso.' : 'Borrador guardado.');
      this.title.set(''); this.desc.set(''); this.genre.set(''); this.year.set(''); this.poster = null;
    } catch (e: any) {
      this.ok.set(false); this.msg.set(e?.error?.message ?? (e?.status === 0 ? 'Sin conexion con el servidor.' : 'No se pudo guardar el titulo.'));
    } finally { this.busy.set(false); }
  }
}
