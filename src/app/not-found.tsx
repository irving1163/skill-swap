import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="container-x grid min-h-[60vh] place-items-center py-20 text-center">
      <div>
        <p className="font-display text-8xl font-extrabold text-navy-100">404</p>
        <h1 className="mt-2 text-3xl font-bold">This page swapped itself out.</h1>
        <p className="mt-2 text-navy-500">The page you’re looking for doesn’t exist or has moved.</p>
        <div className="mt-6 flex justify-center gap-2"><ButtonLink href="/">Go home</ButtonLink><ButtonLink href="/discover" variant="outline">Explore skills</ButtonLink></div>
      </div>
    </div>
  );
}
