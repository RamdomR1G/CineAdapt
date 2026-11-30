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
