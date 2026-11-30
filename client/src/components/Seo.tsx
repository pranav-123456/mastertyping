const SITE = (import.meta.env.VITE_SITE_URL ?? '').replace(/\/$/, '');

/** React 19 hoists <title>/<meta>/<link> into <head> automatically. */
export function Seo({ title, description, path }: { title: string; description?: string; path?: string }) {
  const full = `${title} · MasterTyping`;
  return (
    <>
      <title>{full}</title>
      {description && <meta name="description" content={description} />}
      <meta property="og:title" content={full} />
      {description && <meta property="og:description" content={description} />}
      {SITE && path !== undefined && <link rel="canonical" href={`${SITE}${path}`} />}
    </>
  );
}
