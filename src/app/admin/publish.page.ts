import { Component, OnInit, signal } from '@angular/core';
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
      <ion-list [inset]="true">
        <ion-list-header><ion-label>Nuevo episodio</ion-label></ion-list-header>
        <ion-item>
          <ion-select id="ep-series" label="Serie" labelPlacement="stacked" placeholder="Elige una serie" [value]="serieId()" (ionChange)="serieId.set($event.detail.value)">
            @for (s of series(); track s.id) { <ion-select-option [value]="s.id">{{ s.title }}</ion-select-option> }
          </ion-select>
        </ion-item>
        <ion-item><ion-input id="ep-season" label="Temporada" labelPlacement="stacked" type="number" [value]="epSeason()" (ionInput)="epSeason.set($any($event.target).value)"></ion-input></ion-item>
        <ion-item><ion-input id="ep-number" label="Numero de episodio" labelPlacement="stacked" type="number" [value]="epNumber()" (ionInput)="epNumber.set($any($event.target).value)"></ion-input></ion-item>
        <ion-item><ion-input id="ep-title" label="Titulo del episodio" labelPlacement="stacked" maxlength="200" [value]="epTitle()" (ionInput)="epTitle.set($any($event.target).value)"></ion-input></ion-item>
        <ion-item><ion-textarea id="ep-desc" label="Descripcion" labelPlacement="stacked" [autoGrow]="true" [value]="epDesc()" (ionInput)="epDesc.set($any($event.target).value)"></ion-textarea></ion-item>
        <ion-item><ion-input id="ep-url" label="Enlace del video (opcional)" labelPlacement="stacked" [value]="epUrl()" (ionInput)="epUrl.set($any($event.target).value)"></ion-input></ion-item>
        <ion-item lines="none"><ion-button id="ep-send" (click)="submitEpisode()" [disabled]="busy()">Publicar episodio</ion-button></ion-item>
        @if (epMsg()) { <ion-item lines="none"><ion-note id="ep-msg" [color]="epOk() ? 'success' : 'danger'">{{ epMsg() }}</ion-note></ion-item> }
      </ion-list>
    }
  </ion-content>`,
})
export class PublishPage implements OnInit {
  title = signal(''); desc = signal(''); type = signal<'movie' | 'series'>('movie'); genre = signal(''); year = signal(''); status = signal<'published' | 'draft'>('published');
  msg = signal(''); ok = signal(false); busy = signal(false);
  poster: File | null = null;
  series = signal<any[]>([]); serieId = signal<number | null>(null); epSeason = signal('1'); epNumber = signal(''); epTitle = signal(''); epDesc = signal(''); epUrl = signal('');
  epMsg = signal(''); epOk = signal(false);
  constructor(private api: ApiService, public auth: AuthService) {}

  async ngOnInit() {
    if (!this.auth.user()?.isAdmin) return;
    try { this.series.set(await this.api.listSeries()); } catch { this.series.set([]); }
  }

  /** Primer error de validacion del episodio, o null si los datos son correctos. */
  validarEpisodio(): string | null {
    if (!this.serieId()) return 'Elige la serie.';
    const t = Number(this.epSeason()), n = Number(this.epNumber());
    if (!Number.isInteger(t) || t < 1 || !Number.isInteger(n) || n < 1) return 'La temporada y el numero de episodio deben ser enteros mayores a cero.';
    if (!this.epTitle().trim()) return 'El titulo del episodio es obligatorio.';
    return null;
  }

  /** Publica un episodio (crea la temporada si no existe); el servidor avisa por push a los suscritos. */
  async submitEpisode() {
    const error = this.validarEpisodio();
    if (error) { this.epOk.set(false); this.epMsg.set(error); return; }
    this.busy.set(true); this.epMsg.set('');
    try {
      const id = this.serieId() as number, numT = Number(this.epSeason());
      const detalle = await this.api.getSeries(id);
      let temporada = (detalle.seasons ?? []).find((x: any) => Number(x.season_number) === numT);
      if (!temporada) temporada = await this.api.createSeason(id, numT);
      const body: any = { season_id: temporada.id, episode_number: Number(this.epNumber()), title: this.epTitle().trim() };
      if (this.epDesc().trim()) body.description = this.epDesc().trim();
      if (this.epUrl().trim()) body.external_video_url = this.epUrl().trim();
      await this.api.createEpisode(body);
      this.epOk.set(true);
      this.epMsg.set('Episodio publicado. Los usuarios suscritos recibiran el aviso.');
      this.epNumber.set(String(Number(this.epNumber()) + 1)); this.epTitle.set(''); this.epDesc.set(''); this.epUrl.set('');
    } catch (e: any) {
      this.epOk.set(false); this.epMsg.set(e?.error?.message ?? (e?.status === 0 ? 'Sin conexion con el servidor.' : 'No se pudo publicar el episodio.'));
    } finally { this.busy.set(false); }
  }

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
