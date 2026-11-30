import { Link } from 'react-router-dom';
import { Seo } from '@/components/Seo';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <Seo title="Page not found" />
      <div className="font-mono text-7xl font-extrabold text-accent">404</div>
      <h1 className="text-2xl font-bold">Typo in the URL?</h1>
      <p className="text-muted">We couldn’t find that page. Even the fastest typists hit the wrong key sometimes.</p>
      <Link to="/" className="btn btn-primary">
        Back to home
      </Link>
    </div>
  );
}
