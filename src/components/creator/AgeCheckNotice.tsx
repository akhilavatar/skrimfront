import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PERSONAL_DETAILS_PATH } from '../../lib/moneyAgeCheck';

/**
 * Creator round 3: shown when a money tool needs an 18+ date of birth.
 * The message itself comes from the server; this adds the one tap that
 * fixes it.
 */
export function AgeCheckNotice({ message }: { message: string }) {
  const navigate = useNavigate();
  return (
    <div className="text-[12px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3" role="alert">
      <p>{message}</p>
      <button
        type="button"
        onClick={() => navigate(PERSONAL_DETAILS_PATH)}
        className="mt-2 min-h-11 px-4 rounded-lg bg-amber-500/20 text-amber-100 font-bold"
      >
        Add date of birth
      </button>
    </div>
  );
}
