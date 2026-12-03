import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border bg-card p-6 text-center">
      <h1 className="text-xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">The page you are looking for does not exist in this prototype.</p>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary underline">
        Go to the home screen
      </Link>
    </div>
  );
}
