import type { Metadata } from 'next';
import './globals.css';
import { BootstrapProvider } from '@/components/BootstrapProvider';
import { AuthProvider } from '@/components/AuthProvider';
import AppFrame from '@/components/AppFrame';
import { LanguageProvider } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'QAP — অনুসন্ধানী শিক্ষালয় পাবনা',
  description: 'Quest Academy Pabna — স্কুল ম্যানেজমেন্ট (বেতন, রশিদ, রুটিন, শিক্ষক, ব্যয়)',
};

// The theme script MUST live in <head> so it runs before any CSS or body
// content is parsed — that is what prevents a flash of the wrong theme.
// suppressHydrationWarning on <html> is the standard Next.js pattern for
// theme scripts: the server renders <html> without data-theme, the script
// adds it on the client, and React must not treat that as a mismatch.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('qap-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Kalpurush&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <LanguageProvider>
          <AuthProvider>
            <BootstrapProvider>
              <AppFrame>{children}</AppFrame>
            </BootstrapProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
