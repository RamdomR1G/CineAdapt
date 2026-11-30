/** Entrega 3 - pantalla de publicacion del administrador (validacion y envio). */
import { PublishPage } from '../src/app/admin/publish.page';

function crear(isAdmin = true, crear: any = async () => ({ id: 1 })) {
  const api: any = { createContent: jest.fn(crear) };
  const auth: any = { user: () => ({ isAdmin }) };
  const page = new PublishPage(api, auth);
  return { page, api };
}
const llenar = (p: PublishPage, o: Partial<{ t: string; d: string; y: string }> = {}) => { p.title.set(o.t ?? 'Estreno'); p.desc.set(o.d ?? 'Sinopsis'); p.year.set(o.y ?? '2026'); };

describe('PublishPage', () => {
  it('validar: vacios, anio invalido y datos correctos', () => {
    const { page } = crear();
    expect(page.validar()).toMatch(/obligatorios/);
    llenar(page, { t: '   ' }); expect(page.validar()).toMatch(/obligatorios/);
    for (const y of ['99', 'abcd', '1500', '2999']) { llenar(page, { y }); expect(page.validar()).toMatch(/anio/); }
    llenar(page); expect(page.validar()).toBeNull();
    llenar(page, { y: '' }); expect(page.validar()).toBeNull();
  });
  it('no envia nada si la validacion falla', async () => {
    const { page, api } = crear(); await page.submit();
    expect(api.createContent).not.toHaveBeenCalled(); expect(page.ok()).toBe(false); expect(page.msg()).toMatch(/obligatorios/);
  });
  it('publica: arma el formulario, avisa que habra notificacion y limpia los campos', async () => {
    const { page, api } = crear(); llenar(page); page.genre.set('Drama'); page.poster = new File(['x'], 'p.png');
    await page.submit();
    const fd: FormData = api.createContent.mock.calls[0][0];
    expect(fd.get('title')).toBe('Estreno'); expect(fd.get('status')).toBe('published'); expect(fd.get('type')).toBe('movie');
    expect(fd.get('genre')).toBe('Drama'); expect(fd.get('release_year')).toBe('2026'); expect((fd.get('poster') as File).name).toBe('p.png');
    expect(page.ok()).toBe(true); expect(page.msg()).toMatch(/suscritos recibiran/); expect(page.title()).toBe(''); expect(page.busy()).toBe(false);
  });
  it('borrador: mensaje distinto y sin campos opcionales', async () => {
    const { page, api } = crear(); llenar(page, { y: '' }); page.status.set('draft');
    await page.submit();
    const fd: FormData = api.createContent.mock.calls[0][0];
    expect(fd.get('genre')).toBeNull(); expect(fd.get('release_year')).toBeNull(); expect(fd.get('poster')).toBeNull();
    expect(page.msg()).toBe('Borrador guardado.');
  });
  it('error del servidor: muestra su mensaje; sin respuesta: mensaje de conexion; otro: mensaje generico', async () => {
    const a = crear(true, async () => { throw { error: { message: 'Titulo, descripcion y tipo son obligatorios.' } }; }); llenar(a.page); await a.page.submit();
    expect(a.page.msg()).toMatch(/obligatorios/); expect(a.page.ok()).toBe(false);
    const b = crear(true, async () => { throw { status: 0 }; }); llenar(b.page); await b.page.submit(); expect(b.page.msg()).toMatch(/Sin conexion/);
    const c = crear(true, async () => { throw new Error('x'); }); llenar(c.page); await c.page.submit(); expect(c.page.msg()).toMatch(/No se pudo guardar/); expect(c.page.busy()).toBe(false);
  });
});

describe('PublishPage: nuevo episodio', () => {
  function ep(over: any = {}) {
    const api: any = {
      listSeries: jest.fn(async () => [{ id: 7, title: 'Serie X' }]),
      getSeries: jest.fn(async () => ({ id: 7, seasons: [{ id: 70, season_number: 1 }] })),
      createSeason: jest.fn(async () => ({ id: 71 })),
      createEpisode: jest.fn(async () => ({ id: 1 })),
      createContent: jest.fn(), ...over,
    };
    const page = new PublishPage(api, { user: () => ({ isAdmin: true }) } as any);
    return { page, api };
  }
  const datos = (p: PublishPage) => { p.serieId.set(7); p.epSeason.set('1'); p.epNumber.set('3'); p.epTitle.set('Piloto'); };
  it('carga las series al abrir (solo administrador) y tolera error', async () => {
    const a = ep(); await a.page.ngOnInit(); expect(a.page.series()).toHaveLength(1);
    const n = new PublishPage({ listSeries: jest.fn() } as any, { user: () => ({ isAdmin: false }) } as any); await n.ngOnInit(); expect((n as any).api.listSeries).not.toHaveBeenCalled();
    const e = ep({ listSeries: jest.fn(async () => { throw new Error('x'); }) }); await e.page.ngOnInit(); expect(e.page.series()).toEqual([]);
  });
  it('validarEpisodio: serie, numeros y titulo', () => {
    const { page } = ep();
    expect(page.validarEpisodio()).toMatch(/serie/); page.serieId.set(7);
    expect(page.validarEpisodio()).toMatch(/enteros/); page.epNumber.set('2'); page.epSeason.set('0'); expect(page.validarEpisodio()).toMatch(/enteros/);
    page.epSeason.set('1'); expect(page.validarEpisodio()).toMatch(/titulo/); page.epTitle.set('A'); expect(page.validarEpisodio()).toBeNull();
  });
  it('sin datos validos no envia nada', async () => { const { page, api } = ep(); await page.submitEpisode(); expect(api.createEpisode).not.toHaveBeenCalled(); expect(page.epOk()).toBe(false); });
  it('usa la temporada existente, envia el episodio y avanza el numero', async () => {
    const { page, api } = ep(); datos(page); page.epDesc.set('Sinopsis'); page.epUrl.set('https://y.be/x');
    await page.submitEpisode();
    expect(api.createSeason).not.toHaveBeenCalled();
    expect(api.createEpisode).toHaveBeenCalledWith({ season_id: 70, episode_number: 3, title: 'Piloto', description: 'Sinopsis', external_video_url: 'https://y.be/x' });
    expect(page.epOk()).toBe(true); expect(page.epMsg()).toMatch(/suscritos recibiran/); expect(page.epNumber()).toBe('4'); expect(page.epTitle()).toBe('');
  });
  it('crea la temporada si no existe', async () => {
    const { page, api } = ep(); datos(page); page.epSeason.set('2');
    await page.submitEpisode();
    expect(api.createSeason).toHaveBeenCalledWith(7, 2);
    expect(api.createEpisode).toHaveBeenCalledWith({ season_id: 71, episode_number: 3, title: 'Piloto' });
  });
  it('serie sin lista de temporadas: la crea; errores del servidor, de red y genericos', async () => {
    const s = ep({ getSeries: jest.fn(async () => ({ id: 7 })) }); datos(s.page); await s.page.submitEpisode(); expect(s.api.createSeason).toHaveBeenCalled();
    const a = ep({ createEpisode: jest.fn(async () => { throw { error: { message: 'duplicado' } }; }) }); datos(a.page); await a.page.submitEpisode(); expect(a.page.epMsg()).toBe('duplicado');
    const b = ep({ getSeries: jest.fn(async () => { throw { status: 0 }; }) }); datos(b.page); await b.page.submitEpisode(); expect(b.page.epMsg()).toMatch(/Sin conexion/);
    const c = ep({ createEpisode: jest.fn(async () => { throw new Error('x'); }) }); datos(c.page); await c.page.submitEpisode(); expect(c.page.epMsg()).toMatch(/No se pudo publicar/); expect(c.page.busy()).toBe(false);
  });
});
