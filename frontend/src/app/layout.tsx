import type { Metadata } from 'next';
import './globals.css';
import { BootstrapProvider } from '@/components/BootstrapProvider';
import Shell from '@/components/Shell';

export const metadata: Metadata = {
  title: 'QAP — অনুসন্ধানী শিক্ষালয় পাবনা',
  description: 'Quest Academy Pabna — স্কুল ম্যানেজমেন্ট (বেতন, রশিদ, রুটিন, শিক্ষক, ব্যয়)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body>
        {/* Apply the saved theme before first paint so there is no flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('qap-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`,
          }}
        />
        <BootstrapProvider>
          <Shell>{children}</Shell>
        </BootstrapProvider>
      </body>
    </html>
  );
}
