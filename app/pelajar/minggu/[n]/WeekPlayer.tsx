'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { addRange, coverageOf, firstGap, mergeVideos, requirement, Settings, VideosState } from '@/lib/coverage';
import { fmt, post } from '@/components/api';
import Confirm from '@/components/Confirm';

type V = { id: string; t: string; ch: string; d: number };
type Prog = { s: number; v: VideosState };

declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void; }
}

function loadYT(): Promise<any> {
  return new Promise(res => {
    if (window.YT?.Player) return res(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT); };
    if (!document.getElementById('yt-api')) {
      const s = document.createElement('script');
      s.id = 'yt-api'; s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    }
  });
}

export default function WeekPlayer({ week, sid, videos, initial, settings, attempt, quizMinutes, quizCount }: {
  week: number; sid: string; videos: V[]; initial: Prog; settings: Settings;
  attempt: { score: number; total: number; pct: number; tries: number } | null; quizMinutes: number; quizCount: number;
}) {
  const router = useRouter();
  const key = `pp:${sid}:${week}`;
  const prog = useRef<Prog>({ s: initial.s, v: initial.v || {} });
  const player = useRef<any>(null);
  const holder = useRef<HTMLDivElement>(null);
  const ready = useRef(false);
  const pending = useRef<string | null>(null);
  const cur = useRef(0);
  const lastT = useRef<number | null>(null);
  const lastSave = useRef(Date.now());
  const lastConfirm = useRef(Date.now());
  const sending = useRef(false);
  const [, force] = useState(0);
  const [curI, setCurI] = useState(0);
  const [modal, setModal] = useState<null | 'quiz' | 'still'>(null);
  const modalRef = useRef(modal); modalRef.current = modal;

  const saveLocal = useCallback(() => {
    try { localStorage.setItem(key, JSON.stringify(prog.current)); } catch { /* storan penuh/ditolak */ }
  }, [key]);

  const sync = useCallback(async (keepalive = false) => {
    if (sending.current && !keepalive) return;
    sending.current = true; lastSave.current = Date.now();
    const sent = prog.current.s;
    try {
      const r = await post<{ seconds: number }>('/api/progress', { week, seconds: sent, videos: prog.current.v }, keepalive);
      if (r.seconds < sent - 60) { prog.current.s = r.seconds + (prog.current.s - sent); saveLocal(); }
    } catch { /* cuba lagi pada kitaran seterusnya */ }
    finally { sending.current = false; }
  }, [week, saveLocal]);

  // Gabung salinan tempatan (jika ada data yang belum sempat dihantar)
  useEffect(() => {
    try {
      const l = JSON.parse(localStorage.getItem(key) || 'null') as Prog | null;
      if (l) {
        prog.current = { s: Math.max(prog.current.s, l.s || 0), v: mergeVideos(prog.current.v, l.v || {}) };
        if (l.s > initial.s) sync();
      }
    } catch { /* abaikan */ }
    const first = videos.findIndex(v => coverageOf(prog.current.v[v.id], v.d) < settings.coverage);
    play(first < 0 ? 0 : first, false);
    force(x => x + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function play(i: number, autoplay = true) {
    cur.current = i; setCurI(i); lastT.current = null;
    const id = videos[i]?.id;
    if (!id) return;
    // Video yang belum cukup: mula dari bahagian pertama yang belum ditonton
    const st = prog.current.v[id];
    const gap = coverageOf(st, videos[i].d) < settings.coverage ? firstGap(st?.r) : 0;
    const dur = st?.d || videos[i].d || 0;
    const start = gap > 5 && gap < dur - 5 ? gap - 2 : 0;
    if (player.current) {
      if (ready.current) autoplay ? player.current.loadVideoById({ videoId: id, startSeconds: start }) : player.current.cueVideoById({ videoId: id, startSeconds: start });
      else pending.current = id;
      return;
    }
    loadYT().then(YT => {
      if (player.current || !holder.current) return;
      const el = document.createElement('div');
      holder.current.replaceChildren(el);
      player.current = new YT.Player(el, {
        host: 'https://www.youtube-nocookie.com', videoId: id,
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1, start },
        events: {
          onReady: () => { ready.current = true; if (pending.current) { player.current.cueVideoById(pending.current); pending.current = null; } },
          onStateChange: (e: { data: number }) => {
            if (e.data === 1) lastConfirm.current = Date.now();
            if (e.data === 2 || e.data === 0) sync();
            if (e.data === 0) {
              const n = videos.findIndex((v, k) => k > cur.current && coverageOf(prog.current.v[v.id], v.d) < settings.coverage);
              if (n > 0) setTimeout(() => play(n), 1200);
            }
          },
          onError: () => {
            const vid = videos[cur.current].id;
            const st = prog.current.v[vid] || (prog.current.v[vid] = { r: [] });
            st.x = 1; saveLocal(); sync(); force(x => x + 1);
          }
        }
      });
    });
  }

  // Detik setiap saat
  useEffect(() => {
    const t = setInterval(() => {
      const p = player.current;
      if (!p || !ready.current || typeof p.getPlayerState !== 'function') return;
      if (p.getPlayerState() !== 1 || document.hidden || modalRef.current) { lastT.current = null; return; }
      const id = videos[cur.current].id;
      prog.current.s += 1;
      const st = prog.current.v[id] || (prog.current.v[id] = { r: [] });
      const d = p.getDuration(); if (d > 0) st.d = Math.round(d);
      const tt = Math.floor(p.getCurrentTime());
      const l = lastT.current;
      st.r = (l !== null && tt >= l && tt - l <= 3) ? addRange(st.r || [], l, tt) : addRange(st.r || [], tt, tt);
      lastT.current = tt;
      saveLocal();
      if (prog.current.s % 5 === 0) force(x => x + 1);
      if (Date.now() - lastSave.current > 60000) sync();
      if (Date.now() - lastConfirm.current > settings.check_minutes * 60000) { p.pauseVideo(); setModal('still'); }
    }, 1000);
    const flush = () => sync(true);
    const vis = () => { if (document.hidden) flush(); };
    const touch = () => { lastConfirm.current = Date.now(); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', flush);
    window.addEventListener('pp-flush', flush);
    document.addEventListener('click', touch);
    document.addEventListener('keydown', touch);
    return () => {
      clearInterval(t); flush();
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('pp-flush', flush);
      document.removeEventListener('click', touch);
      document.removeEventListener('keydown', touch);
      try { player.current?.destroy(); } catch { /* abaikan */ }
      player.current = null; ready.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const req = requirement({ seconds: prog.current.s, videos: prog.current.v }, videos.map(v => ({ youtube_id: v.id, duration_sec: v.d })), settings);
  const f = Math.min(1, req.secs / req.need), C = 2 * Math.PI * 76;
  const lowIdx = req.covs.map((c, i) => c < settings.coverage ? i : -1).filter(i => i >= 0);
  const low = lowIdx.length;
  const v = videos[curI];
  const used = attempt?.tries || 0, left = settings.max_attempts - used;

  if (!videos.length) return <p className="muted">Tiada video untuk minggu ini lagi.</p>;

  return (
    <div className="layout">
      <div>
        <div className="player" ref={holder} />
        <div className="nowp">
          <span className="muted">Sedang dimainkan: {curI + 1}. {v?.t}</span>
          <a href={`https://www.youtube.com/watch?v=${v?.id}`} target="_blank" rel="noopener noreferrer">Buka di YouTube ↗</a>
        </div>
        <div className="vids">
          {videos.map((x, i) => {
            const c = Math.round(req.covs[i] * 100), st = prog.current.v[x.id];
            return (
              <button key={x.id + i} className={'vid' + (i === curI ? ' on' : '')} onClick={() => { play(i); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                <span className="n">{i + 1}</span>
                <span><b>{x.t}</b><small>{x.ch}{st?.x ? ' · tidak boleh dimainkan di sini, tonton di YouTube' : ''}</small>
                  <div className="bar"><i style={{ width: c + '%' }} /></div></span>
                <span className="d">{c >= settings.coverage * 100 ? '✓ ' : <span className="need">{c}%</span>}{fmt(st?.d || x.d)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <aside className="card panel">
        <svg className="ring" viewBox="0 0 180 180" aria-label="Masa tontonan">
          <circle cx="90" cy="90" r="76" fill="none" stroke="var(--line)" strokeWidth="14" />
          <circle cx="90" cy="90" r="76" fill="none" stroke="var(--ball)" strokeWidth="14" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - f)} transform="rotate(-90 90 90)" />
          <text x="90" y="88" textAnchor="middle" fontFamily="Barlow Condensed, system-ui, sans-serif" fontWeight="700" fontSize="40" fill="currentColor">{fmt(Math.min(req.secs, req.need))}</text>
          <text x="90" y="114" textAnchor="middle" fontSize="14" fill="var(--mute)">daripada {req.need / 60}:00</text>
        </svg>
        <ul className="req">
          <li className={req.timeOk ? 'ok' : ''}><i /><span>Tonton sekurang-kurangnya {req.need / 60} minit{req.timeOk ? '' : ` (baki ${fmt(req.need - req.secs)})`}</span></li>
          <li className={req.vidOk ? 'ok' : ''}><i /><span>Setiap video ditonton {Math.round(settings.coverage * 100)}%{req.vidOk ? '' : <> (belum cukup: <b>video {lowIdx.map(i => i + 1).join(', ')}</b>)</>}</span></li>
        </ul>
        {attempt && <div className="chip ok" style={{ marginBottom: 12 }}>Markah tertinggi · {attempt.score}/{attempt.total} ({attempt.pct}%)</div>}
        {left > 0
          ? <button className={'btn' + (attempt ? ' ghost' : '')} disabled={!req.ok} onClick={() => setModal('quiz')}>
              {!req.ok ? 'Kuiz dikunci' : attempt ? `Cuba lagi (cubaan ${used + 1}/${settings.max_attempts})` : `Mula kuiz (cubaan 1/${settings.max_attempts})`}</button>
          : <p className="muted" style={{ margin: 0, fontSize: 14 }}>Semua {settings.max_attempts} cubaan telah digunakan.</p>}
        {req.timeOk && !req.vidOk && (
          <div className="warnbox" role="status">
            Masa tonton sudah cukup, tetapi kuiz masih dikunci kerana <b>{low} video</b> belum ditonton {Math.round(settings.coverage * 100)}%.
            <button className="btn sm" style={{ marginTop: 10, width: '100%' }} onClick={() => { play(lowIdx[0]); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Tonton video {lowIdx[0] + 1} sekarang</button>
          </div>
        )}
        <p className="note">Masa dikira hanya bila video sedang dimainkan dan tab ini dibuka. Setiap video perlu ditonton sendiri, jadi mengulang video yang sama tidak membuka kuiz.</p>
      </aside>

      {modal === 'quiz' && <Confirm title="Mula kuiz?" okText="Mula"
        msg={`${quizCount} soalan, ${quizMinutes} minit. Ini cubaan ${used + 1} daripada ${settings.max_attempts}; markah tertinggi akan dikira. Pastikan sambungan internet stabil.`}
        onCancel={() => setModal(null)}
        onOk={async () => { setModal(null); await sync(); router.push(`/pelajar/kuiz/${week}`); }} />}
      {modal === 'still' && <Confirm title="Masih menonton?" okText="Teruskan"
        msg="Video dijeda. Tekan Teruskan untuk sambung belajar."
        onOk={() => { setModal(null); lastConfirm.current = Date.now(); player.current?.playVideo(); }} />}
    </div>
  );
}
