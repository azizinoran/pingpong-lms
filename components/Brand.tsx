import Link from 'next/link';
export default function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link className="brand" href={href}>
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="13" fill="#ff7a1a" /><path d="M6 10c5 4 13 4 18 0" stroke="#fff" strokeWidth="1.6" fill="none" opacity=".7" /></svg>
      PingPong LMS PMM
    </Link>
  );
}
