import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AI Interview Platform | Smarter Hiring, Better Candidates',
  description: 'AI-powered recruitment and interview platform for Administrators, Recruiters, and Candidates.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-slate-900 text-slate-100 antialiased font-sans min-h-screen">
        {children}
      </body>
    </html>
  );
}
