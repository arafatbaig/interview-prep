'use client';

import { useEffect, useState } from 'react';
import { readDone, setDone } from '@/lib/progress';

export default function DoneToggle({ id }: { id: string }) {
  const [done, setLocal] = useState(false);

  useEffect(() => {
    setLocal(!!readDone()[id]);
  }, [id]);

  return (
    <div className="donebar">
      <p>
        {done
          ? 'Marked as done — it will show struck through on the home page.'
          : 'Finished this section? Mark it so you can see what is left.'}
      </p>
      <button
        className="iconbtn"
        onClick={() => {
          const next = !done;
          setLocal(next);
          setDone(id, next);
        }}
        style={done ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
      >
        {done ? '✓ Done' : 'Mark done'}
      </button>
    </div>
  );
}
