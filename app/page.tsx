import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-xl p-6 text-center">
      <h1 className="text-4xl font-bold">Sofno Menu</h1>
      <p className="my-4 text-[var(--mut)]">Importez vos photos ou PDF de menu et obtenez un menu digital avec QR code.</p>
      <Link href="/signup" className="inline-block rounded-lg bg-[var(--pri)] px-6 py-3 font-semibold text-[var(--pi)]">Commencer</Link>
      <div className="mt-4">
        <a href="/demo" className="text-sm underline text-[var(--mut)]">Voir la démo</a>
      </div>
    </main>
  );
}
