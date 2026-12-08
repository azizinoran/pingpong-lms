'use client';
import { useEffect, useRef } from 'react';

export default function Confirm({ title, msg, okText, onOk, onCancel }: {
  title: string; msg: string; okText: string; onOk: () => void; onCancel?: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className="modal" onKeyDown={e => { if (e.key === 'Escape' && onCancel) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mt">
        <h2 id="mt">{title}</h2>
        <p style={{ margin: 0 }}>{msg}</p>
        <div className="acts">
          {onCancel && <button className="btn ghost" onClick={onCancel}>Batal</button>}
          <button ref={ref} className="btn" onClick={onOk}>{okText}</button>
        </div>
      </div>
    </div>
  );
}
