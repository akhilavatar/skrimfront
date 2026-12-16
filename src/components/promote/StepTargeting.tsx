import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AdTargeting, INTERESTS, LANGUAGES, SCOPE_LABELS, SCOPE_PRICE_PER_DAY } from '../../lib/mock/monetizationMockData';
import { estimateReach as estimateReachReal, buildTargetingFields, PromoteApiError } from '../../lib/promoteApi';
import { useCountUp } from '../../hooks/useCountUp';
import SearchableSelect from '../SearchableSelect';

interface StepTargetingProps {
  targeting: AdTargeting;
  onChange: (targeting: AdTargeting) => void;
  /** @deprecated reach is now fetched live from the real backend; kept for prop-shape stability */
  estimatedReach?: { min: number; max: number };
}

interface CountryOption {
  name: string;
  isoCode: string;
  flag: string;
}
interface StateOption {
  name: string;
  isoCode: string;
}

const REACH_DEBOUNCE_MS = 400;

export function StepTargeting({ targeting, onChange }: StepTargetingProps) {
  const [reach, setReach] = useState<{ min: number; max: number } | null>(null);
  const [reachLoading, setReachLoading] = useState(true);
  const [reachError, setReachError] = useState<string | null>(null);

  // Real, debounced reach estimate — POST /promote/estimate-reach, a real
  // COUNT(*) against real accounts (±15% band), not a fabricated multiplier
  // chain. Debounced so rapid filter taps (age sliders, interest toggles)
  // don't fire a request per tick.
  useEffect(() => {
    let cancelled = false;
    // Low round 10 (PRO-B06): don't ask for an estimate until the place the
    // chosen reach needs is filled in (the server would only refuse it).
    const t = targeting as any;
    const needsCity = t.scope === 'city' || t.scope === 'radius';
    const missingPlace = t.scope !== 'worldwide' && (!t.country || (needsCity && (!t.state || !t.city)) || (t.scope === 'state' && !t.state));
    if (missingPlace) {
      setReach(null);
      setReachError(needsCity ? 'Pick a state and city to see an estimate.' : t.scope === 'state' ? 'Pick a state to see an estimate.' : 'Pick a country to see an estimate.');
      setReachLoading(false);
      return;
    }
    setReachLoading(true);
    const timer = setTimeout(async () => {
      try {
        const result = await estimateReachReal(buildTargetingFields(targeting));
        if (!cancelled) {
          setReach(result);
          setReachError(null);
        }
      } catch (err: any) {
        if (!cancelled) {
          setReach(null);
          setReachError(err instanceof PromoteApiError ? err.message : 'Could not estimate reach right now.');
        }
      } finally {
        if (!cancelled) setReachLoading(false);
      }
    }, REACH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // Only the fields the server actually uses for reach should retrigger a fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    targeting.scope,
    targeting.country,
    targeting.state,
    targeting.city,
    targeting.ageMin,
    targeting.ageMax,
    targeting.gender,
    targeting.interests.join(','),
    targeting.languages.join(','),
  ]);

  const minCount = useCountUp(reach?.min ?? 0, 300);
  const maxCount = useCountUp(reach?.max ?? 0, 300);

  // Full world country/state/city data comes from the `country-state-city` package
  // (250 countries, ~5k states/provinces, ~148k cities). It's loaded lazily via a
  // dynamic import so this ~8MB dataset only downloads when someone actually opens
  // the targeting step, instead of bloating the app's initial bundle.
  const cscModule = useRef<any>(null);
  const [countriesLoading, setCountriesLoading] = useState(true);
  // Medium round 12 (JRN-B19): the country list can fail to download; say so
  // and offer a retry instead of "Loading…" forever.
  const [countriesError, setCountriesError] = useState(false);
  const [countriesTry, setCountriesTry] = useState(0);
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [states, setStates] = useState<StateOption[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [loadingMetadata, setLoadingMetadata] = useState(true);
  const [asyncInterests, setAsyncInterests] = useState<string[]>([]);
  const [asyncLanguages, setAsyncLanguages] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    const fetchMetadata = async () => {
      setLoadingMetadata(true);
      await new Promise((resolve) => setTimeout(resolve, 250));
      if (!cancelled) {
        setAsyncInterests(INTERESTS);
        setAsyncLanguages(LANGUAGES);
        setLoadingMetadata(false);
      }
    };
    fetchMetadata();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setCountriesLoading(true);
    setCountriesError(false);
    import('country-state-city').then((mod) => {
      if (cancelled) return;
      cscModule.current = mod;
      const list: CountryOption[] = mod.Country.getAllCountries()
        .map((c: any) => ({ name: c.name, isoCode: c.isoCode, flag: c.flag }))
        .sort((a: CountryOption, b: CountryOption) => a.name.localeCompare(b.name));
      setCountries(list);
      setCountriesLoading(false);
    }).catch(() => {
      if (cancelled) return;
      setCountriesLoading(false);
      setCountriesError(true);
    });
    return () => {
      cancelled = true;
    };
  }, [countriesTry]);

  const missingLocation = targeting.scope === 'worldwide' ? null
    : !targeting.country ? 'Pick a country to continue.'
    : (targeting.scope === 'radius' || targeting.scope === 'city') && !targeting.state ? 'Pick a state, then a city, to continue.'
    : (targeting.scope === 'radius' || targeting.scope === 'city') && !targeting.city ? (targeting.scope === 'radius' ? 'Pick the city at the centre of your area to continue.' : 'Pick a city to continue.')
    : targeting.scope === 'state' && !targeting.state ? 'Pick a state to continue.'
    : null;

  const currentCountryIso = useMemo(
    () => countries.find((c) => c.name === targeting.country)?.isoCode,
    [countries, targeting.country]
  );

  useEffect(() => {
    if (!cscModule.current || !currentCountryIso) {
      setStates([]);
      return;
    }
    const list: StateOption[] = cscModule.current.State.getStatesOfCountry(currentCountryIso)
      .map((s: any) => ({ name: s.name, isoCode: s.isoCode }))
      .sort((a: StateOption, b: StateOption) => a.name.localeCompare(b.name));
    setStates(list);
  }, [currentCountryIso, countriesLoading]);

  const currentStateIso = useMemo(
    () => states.find((s) => s.name === targeting.state)?.isoCode,
    [states, targeting.state]
  );

  useEffect(() => {
    if (!cscModule.current || !currentCountryIso || !currentStateIso) {
      setCities([]);
      return;
    }
    const raw: string[] = cscModule.current.City.getCitiesOfState(currentCountryIso, currentStateIso).map(
      (c: any) => c.name as string
    );
    const unique = Array.from(new Set(raw)).sort((a, b) => a.localeCompare(b));
    setCities(unique);
  }, [currentCountryIso, currentStateIso]);

  const toggleInterest = (interest: string) => {
    const has = targeting.interests.includes(interest);
    onChange({
      ...targeting,
      interests: has ? targeting.interests.filter((i) => i !== interest) : [...targeting.interests, interest],
    });
  };

  return (
    <div className="flex flex-col gap-5 pt-2">
      <h2 className="text-lg font-bold text-white">Who should see this?</h2>

      {/* Reach scope — flat price per day, no auction */}
      <div>
        <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Ad reach</label>
        <div className="grid grid-cols-2 gap-2">
          {(['radius', 'city', 'state', 'country'] as const).map((s) => (
            <button
              key={s}
              onClick={() => onChange({ ...targeting, scope: s })}
              className={`flex flex-col items-start gap-0.5 px-4 py-3 rounded-xl text-left ${
                targeting.scope === s ? 'bg-neon-purple text-white' : 'bg-skrim-surface text-gray-400'
              }`}
            >
              <span className="text-xs font-bold">{SCOPE_LABELS[s]}</span>
              <span className={`text-xs ${targeting.scope === s ? 'text-white/80' : 'text-gray-500'}`}>₹{SCOPE_PRICE_PER_DAY[s]}/day</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => onChange({ ...targeting, scope: 'worldwide' })}
          className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl mt-2 ${
            targeting.scope === 'worldwide' ? 'bg-neon-purple text-white' : 'bg-skrim-surface text-gray-400'
          }`}
        >
          <span className="text-xs font-bold">🌍 {SCOPE_LABELS.worldwide} — show my ad in every country</span>
          <span className={`text-xs shrink-0 ${targeting.scope === 'worldwide' ? 'text-white/80' : 'text-gray-500'}`}>₹{SCOPE_PRICE_PER_DAY.worldwide}/day</span>
        </button>
        <button
          onClick={() => onChange({ ...targeting, scope: 'radius', radiusKm: 5 })}
          className="w-full text-left px-4 py-2.5 rounded-xl mt-2 bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-bold"
        >
          ⚡ Quick boost: show only to people near me (5 km)
        </button>
      </div>

      {/* Location cascade — only needed when scope requires it; worldwide skips location entirely */}
      {targeting.scope === 'worldwide' ? (
        <p className="text-xs text-gray-500 -mt-2">No location needed — your ad will be shown to people in every country.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <SearchableSelect
            label="Country"
            value={targeting.country}
            loading={countriesLoading}
            options={countries.map((c) => ({ value: c.name, label: `${c.flag} ${c.name}` }))}
            placeholder="Select country"
            onChange={(v) => onChange({ ...targeting, country: v, state: null, city: null })}
          />
          {targeting.scope !== 'country' && states.length > 0 && (
            <SearchableSelect
              label="State"
              value={targeting.state || ''}
              options={states.map((s) => ({ value: s.name, label: s.name }))}
              placeholder="Select state"
              emptyText="No states found"
              onChange={(v) => onChange({ ...targeting, state: v || null, city: null })}
            />
          )}
          {(targeting.scope === 'city' || targeting.scope === 'radius') && cities.length > 0 && (
            <SearchableSelect
              label={targeting.scope === 'radius' ? 'City (center point)' : 'City'}
              value={targeting.city || ''}
              options={cities.map((c) => ({ value: c, label: c }))}
              placeholder="Select city"
              emptyText="No cities found"
              onChange={(v) => onChange({ ...targeting, city: v || null })}
            />
          )}
          {countriesError && (
            <div className="flex items-center justify-between gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2" role="alert">
              <span>Couldn't load the list of places. Check your connection.</span>
              <button type="button" onClick={() => setCountriesTry((n) => n + 1)} className="font-bold text-white/80 underline">Try again</button>
            </div>
          )}
          {targeting.scope === 'radius' && (
            <p className="text-xs text-gray-500">Your ad will show to people within {targeting.radiusKm} km of the selected city.</p>
          )}
          {missingLocation && !countriesLoading && !countriesError && (
            <p className="text-xs font-semibold text-amber-400" data-testid="targeting-missing">{missingLocation}</p>
          )}
        </div>
      )}

      {/* Age range */}
      <div>
        <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">
          Age range: {targeting.ageMin} – {targeting.ageMax}
        </label>
        <div className="flex gap-3">
          <input
            type="range" min={13} max={65} value={targeting.ageMin}
            onChange={(e) => onChange({ ...targeting, ageMin: Math.min(Number(e.target.value), targeting.ageMax - 1) })}
            className="w-full accent-neon-purple"
          />
          <input
            type="range" min={13} max={65} value={targeting.ageMax}
            onChange={(e) => onChange({ ...targeting, ageMax: Math.max(Number(e.target.value), targeting.ageMin + 1) })}
            className="w-full accent-neon-purple"
          />
        </div>
      </div>

      {/* Gender / interests / language targeting were removed: nobody's
          profile has gender, interests or language, so the server could never
          actually apply them (ads were shown to everyone anyway). */}

      {/* Device */}
      <div>
        <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Device</label>
        <div className="flex gap-2">
          {(['all', 'android', 'ios'] as const).map((d) => (
            <button
              key={d}
              onClick={() => onChange({ ...targeting, device: d })}
              aria-pressed={targeting.device === d}
              className={`flex-1 min-h-11 rounded-xl text-xs font-bold capitalize ${
                targeting.device === d ? 'bg-neon-purple text-white' : 'bg-skrim-surface text-gray-400'
              }`}
            >
              {d === 'all' ? 'All Devices' : d === 'ios' ? 'iOS' : 'Android'}
            </button>
          ))}
        </div>
      </div>

      {/* Frequency cap */}
      <div>
        <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">
          Frequency cap: max {targeting.frequencyCap}x per person / day
        </label>
        <input
          type="range" min={1} max={10} value={targeting.frequencyCap}
          onChange={(e) => onChange({ ...targeting, frequencyCap: Number(e.target.value) })}
          className="w-full accent-neon-purple"
        />
        <p className="text-xs text-gray-500 mt-1">Lower caps reduce ad fatigue; higher caps increase repeat impressions.</p>
      </div>

      {/* Estimated reach — real, from POST /promote/estimate-reach */}
      <div className="bg-skrim-surface rounded-2xl border border-white/5 p-4">
        <div className="flex justify-between items-center mb-1">
          <h3 className="font-bold text-white text-sm">Estimated Reach</h3>
          {reachError ? (
            <span className="text-red-400 text-xs font-semibold">Unavailable</span>
          ) : reachLoading && !reach ? (
            <span className="flex items-center gap-1.5 text-white/40 text-xs font-semibold">
              <span className="w-3 h-3 rounded-full border-2 border-white/20 border-t-neon-blue animate-spin" />
              Estimating…
            </span>
          ) : (
            <span className={`text-neon-blue font-bold tracking-tight text-sm transition-opacity ${reachLoading ? 'opacity-50' : 'opacity-100'}`}>
              {Math.round(minCount).toLocaleString()} – {Math.round(maxCount).toLocaleString()}
            </span>
          )}
        </div>
        <p className="text-xs text-gray-500">{reachError || 'People who may see your ad'}</p>
      </div>
    </div>
  );
}
