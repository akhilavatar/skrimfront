import React, { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useWorlds } from '../hooks/useWorldMembership';
import * as worldsApi from '../lib/worldsApi';
import { formatRupees } from '../constants/worldCategories';

const ROLE_LABEL: Record<string, string> = { owner: 'Owner', admin: 'Admin', moderator: 'Moderator', member: 'Member' };

const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** "My Membership" — your real role, join date and what you paid (it used to show a made-up monthly plan). */
export default function MemberSubscriptionScreen() {
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const { communities = [] } = useWorlds();
  const world = communities.find((w) => w.id === id);
  const [access, setAccess] = useState<worldsApi.MyWorldAccess | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    worldsApi
      .getMyWorldAccess(id)
      .then(setAccess)
      .catch((err: any) => setError(err?.code === 'forbidden' ? "You're not a member of this World." : err?.message || "Couldn't load your membership."));
  }, [id]);

  const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex items-center justify-between p-4 border-b border-white/5 last:border-b-0">
      <span className="text-sm text-white/50">{label}</span>
      <span className="text-sm font-bold text-white text-right">{value}</span>
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-[#0A0A14] text-white" data-testid="my-membership-screen">
      <div className="flex items-center gap-3 px-4 h-14 border-b border-white/5">
        <button onClick={() => navigate(-1)} aria-label="Back" className="min-w-11 min-h-11 -ml-2 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-bold">My Membership</h1>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {error ? (
          <p className="text-sm text-red-400 text-center py-10">{error}</p>
        ) : !access ? (
          <p className="text-sm text-white/50 text-center py-10">Loading…</p>
        ) : (
          <>
            <p className="text-xl font-black mb-4">{world?.name ?? 'This World'}</p>
            <div className="bg-skrim-surface-4 rounded-2xl border border-white/10 overflow-hidden mb-4">
              <Row label="Your role" value={ROLE_LABEL[access.role] ?? access.role} />
              <Row label="Member since" value={fmtDate(access.joinedAt)} />
              <Row
                label="Access"
                value={access.role === 'owner' ? 'You own this World' : access.payment ? 'Paid · lifetime' : 'Free'}
              />
              {access.payment && (
                <>
                  <Row label="You paid" value={`${formatRupees(access.payment.amountPaise)} (one-time)`} />
                  <Row label="Paid on" value={fmtDate(access.payment.paidAt)} />
                  <Row label="Paid with" value={access.payment.method === 'coins' ? 'Skrim Coins' : 'UPI / card'} />
                </>
              )}
            </div>
            <p className="text-[12px] text-white/40 leading-relaxed">
              Paid Worlds charge once — there's nothing to renew or cancel. To leave, use “In this World” on the World page.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
