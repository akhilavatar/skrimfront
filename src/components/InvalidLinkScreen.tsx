import React from 'react';
import { Link2Off } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

/** TRM-B28: shown for a link that can't be read, instead of raw errors. */
export default function InvalidLinkScreen() {
  const navigate = useNavigate();
  return (
    <div role="alert" className="w-full h-full min-h-[100dvh] flex flex-col items-center justify-center bg-[#0A0A0A] text-white p-6 text-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-neon-purple/15 border border-neon-purple/30 flex items-center justify-center">
        <Link2Off className="w-7 h-7 text-neon-purple" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-bold">This link isn't valid</h2>
      <p className="text-sm text-gray-400 max-w-xs">It may be cut off or mistyped. Ask the person who sent it for a new one.</p>
      <button onClick={() => navigate('/', { replace: true })} className="btn-primary min-h-11 px-6 rounded-xl text-sm font-bold">
        Go Home
      </button>
    </div>
  );
}
