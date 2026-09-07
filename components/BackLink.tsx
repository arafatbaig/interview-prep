import Link from 'next/link';

/**
 * A visible way back. The breadcrumb alone is 11px uppercase, which is a
 * poor tap target — and on a phone there is no sidebar to fall back on.
 */
export default function BackLink({
  href = '/',
  label = 'All sections',
}: {
  href?: string;
  label?: string;
}) {
  return (
    <Link href={href} className="backlink">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
           strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M11 18l-6-6 6-6" />
      </svg>
      <span>{label}</span>
    </Link>
  );
}
