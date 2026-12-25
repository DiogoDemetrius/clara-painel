import type { NextConfig } from 'next';

const config: NextConfig = {
  // Só a imagem Docker usa o servidor autônomo.
  output: process.env.SAIDA_AUTONOMA === 'true' ? 'standalone' : undefined,
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:caminho*',
      headers: [
        // O navegador ignora sem HTTPS, então não atrapalha o uso em localhost.
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'same-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
      ],
    },
  ],
};
export default config;
