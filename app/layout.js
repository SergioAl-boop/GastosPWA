import './globals.css';

export const metadata = {
  title: 'Gestión de gastos',
  description: 'Cartera digital personal que funciona sin conexión',
  manifest: '/manifest.json',
  icons: { icon: '/icons/icon-192x192.png', apple: '/icons/icon-192x192.png' },
};
export const viewport = { themeColor: '#059669' };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
