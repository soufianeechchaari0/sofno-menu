import "./globals.css";

export const metadata = { title: "Sofno Menu", description: "Créez votre menu digital en quelques minutes" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
