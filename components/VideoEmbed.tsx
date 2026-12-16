import { embedSrc, parseVideo } from '@/lib/rubric';

/** Paparkan video pelajar daripada pautan YouTube / Google Drive. Pautan lain: butang buka. */
export default function VideoEmbed({ url, title }: { url: string; title?: string }) {
  const v = parseVideo(url);
  const src = v && embedSrc(v);
  return (
    <div>
      {src ? (
        <div className="player">
          <iframe src={src} title={title || 'Video pelajar'} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        </div>
      ) : (
        <div className="player noembed">
          <p>Pautan ini tidak boleh dipaparkan di sini.</p>
          <a className="btn" href={url} target="_blank" rel="noopener noreferrer">Buka video di tab baharu ↗</a>
        </div>
      )}
      <div className="nowp">
        <span className="muted" style={{ wordBreak: 'break-all' }}>{v?.kind === 'drive' ? 'Google Drive' : v?.kind === 'youtube' ? 'YouTube' : 'Pautan luar'} · {url}</span>
        <a href={url} target="_blank" rel="noopener noreferrer">Buka asal ↗</a>
      </div>
    </div>
  );
}
