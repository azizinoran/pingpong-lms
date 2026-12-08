export default function Court() {
  return (
    <svg className="court" viewBox="0 0 360 220" role="img" aria-label="Meja pingpong dilihat dari atas">
      <defs>
        <linearGradient id="tb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a65ad" /><stop offset="1" stopColor="#174377" /></linearGradient>
      </defs>
      <ellipse cx="180" cy="200" rx="150" ry="14" fill="#000" opacity=".25" />
      <rect x="30" y="40" width="300" height="150" rx="6" fill="url(#tb)" stroke="#fff" strokeWidth="4" />
      <line x1="30" y1="115" x2="330" y2="115" stroke="#fff" strokeWidth="2" />
      <rect x="176" y="30" width="8" height="170" rx="2" fill="#e8eef7" />
      <rect x="178" y="30" width="4" height="170" fill="#0f1b2d" opacity=".35" />
      <path d="M70 160 Q130 20 250 80 T310 70" fill="none" stroke="#ffd0a8" strokeWidth="2.5" strokeDasharray="3 7" strokeLinecap="round" />
      <circle cx="310" cy="70" r="9" fill="#ff7a1a" /><circle cx="307" cy="67" r="3" fill="#fff" opacity=".7" />
    </svg>
  );
}
