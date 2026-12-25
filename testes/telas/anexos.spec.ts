import { expect, type Page, test } from '@playwright/test';
import { DEMO } from '../../playwright.config';
import { abrirDemo, FOTO } from './apoio';

// Microfone de mentira do próprio Chrome.
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

const mensagens = (p: Page) => p.getByRole('region', { name: 'Mensagens' });
const enviar = (p: Page) => p.getByRole('button', { name: 'Enviar', exact: true });
async function abrir(page: Page) {
  await abrirDemo(page, '/conversas');
  await page.getByLabel('Buscar por nome ou telefone').fill('Marcos Vilela');
  await page.locator('main').getByRole('link', { name: 'Marcos Vilela' }).click();
  await expect(page.getByLabel('Mensagem para Marcos Vilela')).toBeVisible();
}

test('anexa pelo menu, mostra a prévia, envia com legenda e amplia', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Anexar' }).click();
  const escolher = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name: 'Fotos e vídeos' }).click();
  await (await escolher).setFiles([{ name: 'fachada.png', mimeType: 'image/png', buffer: FOTO }, { name: 'sobra.png', mimeType: 'image/png', buffer: FOTO }]);
  const lista = page.getByRole('list', { name: 'Arquivos para enviar' });
  await expect(lista.getByRole('listitem')).toHaveCount(2);
  await lista.getByRole('button', { name: 'Tirar sobra.png' }).click();
  await page.getByPlaceholder('Escreva uma legenda').fill('Nossa entrada');
  await page.keyboard.press('Enter');
  await expect(lista).toHaveCount(0);
  const balao = mensagens(page).getByRole('listitem').filter({ hasText: 'Nossa entrada' });
  await expect(balao.getByRole('img', { name: 'Lida' })).toBeVisible({ timeout: 9_000 });
  await expect(balao).toHaveCount(1);
  await expect.poll(() => balao.getByRole('img', { name: 'fachada.png' }).evaluate((i: HTMLImageElement) => i.src.includes('/api/arquivos/') && i.naturalWidth)).toBe(320);
  await balao.getByRole('button', { name: 'Ampliar fachada.png' }).click();
  await expect(page.getByRole('dialog', { name: 'fachada.png' }).getByRole('link', { name: 'Baixar' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('solta e cola arquivos, e recusa o que o WhatsApp não aceita', async ({ page }) => {
  await abrir(page);
  const evento = (tipo: string, nome: string, mime: string) => page.evaluate(([t, n, m]) => {
    const d = new DataTransfer();
    d.items.add(new File(['conteudo'], n!, { type: m! }));
    const alvo = t === 'paste' ? document.querySelector('textarea')! : document.body;
    alvo.dispatchEvent(t === 'paste' ? new ClipboardEvent(t, { clipboardData: d, bubbles: true, cancelable: true }) : new DragEvent(t!, { dataTransfer: d, bubbles: true, cancelable: true }));
  }, [tipo, nome, mime]);
  await evento('dragover', 'preparo.pdf', 'application/pdf');
  await expect(page.getByText('Solte aqui para anexar')).toBeVisible();
  await evento('drop', 'preparo.pdf', 'application/pdf');
  await expect(page.getByText('Solte aqui para anexar')).toHaveCount(0);
  await evento('paste', 'outro.pdf', 'application/pdf');
  await expect(page.getByRole('list', { name: 'Arquivos para enviar' }).getByRole('listitem')).toHaveCount(2);
  await evento('drop', 'virus.exe', 'application/x-msdownload');
  await expect(page.getByText('O WhatsApp não aceita este tipo de arquivo: virus.exe')).toBeVisible();
  await expect(mensagens(page).getByRole('listitem').last()).toBeInViewport({ ratio: 1 }); // o campo cresceu e não cobriu a última
  await enviar(page).click();
  await expect(mensagens(page).getByRole('link', { name: /preparo\.pdf/ })).toHaveAttribute('href', /^\/api\/arquivos\//, { timeout: 9_000 });
  await expect(mensagens(page).getByRole('link', { name: /\.pdf/ })).toHaveText([/preparo/, /outro/]);
});

test('grava áudio, ouve antes, envia e toca na conversa', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Gravar áudio' }).click();
  const gravacao = page.getByRole('group', { name: 'Gravação de áudio' });
  await expect(gravacao.getByText('0:01')).toBeVisible();
  await gravacao.getByRole('button', { name: 'Descartar áudio' }).click();
  await expect(page.getByLabel('Mensagem para Marcos Vilela')).toBeFocused();

  await page.getByRole('button', { name: 'Gravar áudio' }).click();
  await expect(gravacao.getByText('0:02')).toBeVisible();
  expect(await gravacao.locator('span[style]').evaluateAll((b) => Math.max(...b.map((x) => parseFloat((x as HTMLElement).style.height))))).toBeGreaterThan(6); // o som mexe as barras
  await gravacao.getByRole('button', { name: 'Parar e ouvir' }).click();
  await gravacao.getByRole('button', { name: 'Ouvir o áudio' }).click();
  await expect(gravacao.getByRole('button', { name: 'Parar o áudio' })).toBeVisible();
  await gravacao.getByRole('button', { name: 'Enviar áudio' }).click();

  const balao = mensagens(page).getByRole('listitem').filter({ has: page.getByRole('slider') });
  await expect(balao.getByRole('img', { name: 'Lida' })).toBeVisible({ timeout: 9_000 });
  await expect(balao.locator('audio')).toHaveAttribute('src', /^\/api\/arquivos\//);
  await balao.getByRole('button', { name: 'Ouvir o áudio' }).click();
  await expect.poll(() => balao.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0.3);
});

test('arquivo só com login, e nunca de outra página', async ({ page, request }) => {
  expect((await request.get(`${DEMO}/api/arquivos/x/1`, { maxRedirects: 0 })).status()).toBe(307);
  expect((await request.post(`${DEMO}/api/anexos`, { maxRedirects: 0 })).status()).toBe(307);
  await abrir(page);
  expect((await page.request.post(`${DEMO}/api/anexos`, { headers: { 'sec-fetch-site': 'cross-site' } })).status()).toBe(403);
  expect((await page.request.get(`${DEMO}/api/arquivos/inventado/1`)).status()).toBe(404);
});
