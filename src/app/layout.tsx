import { GeistSans } from 'geist/font/sans';
import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { variaveisDeCor } from '@/dominio/cores';
import { marca } from '@/servidor/contexto';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  await connection(); // o build não tem o .env
  const { nome } = await marca();
  return { title: { default: nome, template: `%s · ${nome}` }, robots: { index: false, follow: false }, icons: { icon: '/marca/icone' } };
}
export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f7f5' },
    { media: '(prefers-color-scheme: dark)', color: '#111211' },
  ],
};

export default async function Raiz({ children }: { children: ReactNode }) {
  await connection();
  const [{ cor }, jar] = await Promise.all([marca(), cookies()]);
  const tema = jar.get('tema')?.value;
  return (
    <html lang="pt-BR" className={GeistSans.variable} data-theme={tema === 'claro' || tema === 'escuro' ? tema : undefined}>
      <head>
        {/* A cor já passou por corValida: nada digitado no .env chega aqui sem conferir. */}
        <style dangerouslySetInnerHTML={{ __html: variaveisDeCor(cor) }} />
      </head>
      <body className="font-sans text-corpo">
        {children}
        <Toaster
          position="top-center"
          // No celular, abaixo do cabeçalho: em cima, cobriria os botões da conversa.
          mobileOffset={{ top: '8.25rem' }}
          containerAriaLabel="Notificações"
          toastOptions={{
            unstyled: true,
            classNames: {
              toast: 'flex w-[var(--width)] items-center gap-2.5 rounded-g border border-linha bg-superficie px-4 py-3 font-sans text-corpo text-tinta shadow-alta',
              title: 'font-medium',
              description: 'text-legenda text-suave',
              cancelButton: 'ml-auto shrink-0 rounded-p px-2 py-1 font-medium text-suave hover:bg-rebaixo [&+[data-action]]:ml-0',
              actionButton: 'ml-auto shrink-0 rounded-p px-2 py-1 font-medium text-acao hover:bg-rebaixo',
              success: '[&_[data-icon]]:text-acao',
              error: '[&_[data-icon]]:text-perigo',
            },
          }}
        />
      </body>
    </html>
  );
}
