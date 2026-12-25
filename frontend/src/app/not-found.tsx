import Link from "next/link";
import { buttonStyles } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-page px-6 text-center">
      <p className="text-8xl font-medium tracking-tight text-brand">404</p>
      <h1 className="text-2xl font-medium text-ink">Page not found</h1>
      <p className="max-w-sm text-ink-soft">
        The page you&apos;re looking for doesn&apos;t exist or has moved.
      </p>
      <Link href="/" className={`${buttonStyles("primary", "lg")} mt-2`}>
        Back to home
      </Link>
    </main>
  );
}
