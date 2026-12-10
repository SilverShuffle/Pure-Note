import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 text-primary-800">
      <h1 className="text-4xl font-bold">Page not found</h1>
      <Link href="/" className="underline">
        Back to home
      </Link>
    </main>
  );
}
