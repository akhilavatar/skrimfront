import React, { useEffect, useRef, useState } from 'react';
import { Home, Compass, PlaySquare, MessageCircle, User, Lock, Orbit, CalendarHeart } from './ui/icons';
import { Link, useLocation } from 'react-router-dom';
import { useBottomTabsStore } from '../store/bottomTabsStore';

// Medium round 13 (SYS-B12): a chat has its own typing bar at the bottom,
// so the tab bar is hidden there (it used to sit under the typing bar, where
// neither could be tapped properly).
const FULL_SCREEN_PATHS = ['/promote', '/chat'];

export function BottomTabs() {
  const location = useLocation();
  const path = location.pathname;
  const hiddenByView = useBottomTabsStore((s) => s.hideRequests > 0);
  // VEL-B18: Stealth mode hides the Veil tab; triple-tapping your avatar on
  // Pulse opens Veil instead.
  const [stealthOn, setStealthOn] = useState(() => {
    try {
      return localStorage.getItem('veil_stealth_enabled') === 'true';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const onToggle = (e: Event) => setStealthOn(!!(e as CustomEvent<{ enabled?: boolean }>).detail?.enabled);
    window.addEventListener('veil_stealth_toggled', onToggle);
    return () => window.removeEventListener('veil_stealth_toggled', onToggle);
  }, []);

  // PRO-B01: full-screen create flows have their own buttons at the bottom,
  // and the tab bar used to sit on top of them (tapping Continue hit
  // "Connect" and threw the draft away). Hide the tabs there.
  // VEL-B03: a Veil chat, its invite sheet and its settings hide the bar too.
  const visible = !FULL_SCREEN_PATHS.some((p) => path === p || path.startsWith(`${p}/`)) && !hiddenByView;

  // Medium round 13: tell the rest of the app how tall the bar is right now
  // (--bottom-nav-h), so screens can keep their last row above it.
  const barRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    const el = barRef.current;
    if (!visible || !el) {
      root.style.setProperty('--bottom-nav-h', '0px');
      return;
    }
    const apply = () => {
      // The bar is only shown on phones (md:hidden); on a wide screen it has no height.
      root.style.setProperty('--bottom-nav-h', `${el.offsetHeight}px`);
    };
    apply();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    ro?.observe(el);
    window.addEventListener('resize', apply);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', apply);
      root.style.setProperty('--bottom-nav-h', '0px');
    };
  }, [visible]);

  if (!visible) return null;

  const allTabs = [
    { name: 'Pulse', path: '/', icon: Home },
    { name: 'Discover', path: '/discover', icon: Compass },
    { name: 'Orbit', path: '/orbit', icon: Orbit },
    { name: 'Vibes', path: '/vibes', icon: PlaySquare },
    { name: 'Connect', path: '/connect', icon: MessageCircle },
    { name: 'Calendar', path: '/calendar', icon: CalendarHeart },
    { name: 'Identity', path: '/identity', icon: User },
    { name: 'Veil', path: '/veil', icon: Lock },
  ];
  const tabs = stealthOn ? allTabs.filter((t) => t.name !== 'Veil') : allTabs;

  return (
    // All 8 tabs share the width equally so every one is visible on a phone
    // (they used to be ≥56px each = 480px, so Identity was cut off and Veil
    // sat off-screen behind a sideways scroll nobody would find).
    <nav ref={barRef} aria-label="Main" className="md:hidden absolute bottom-0 left-0 right-0 glass-panel border-t-0 rounded-t-3xl pb-safe pt-2 px-1 flex items-stretch z-50">
      {tabs.map((tab) => {
        const isActive = path === tab.path;
        const Icon = tab.icon;
        const isVeil = tab.name === 'Veil';
        
        return (
          <Link key={tab.name} to={tab.path} aria-label={tab.name} aria-current={isActive ? 'page' : undefined} className="relative flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-1 px-0.5 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue rounded-2xl">
            {/* Improvement round 5 (VIS-I05): the open tab sits in a glass pill with a cyan-to-purple line under it. */}
            <span className={`flex items-center justify-center h-8 rounded-full transition-all duration-300 ${
              isActive ? (isVeil ? 'w-12 bg-veil-green/15 border border-veil-green/30' : 'w-12 bg-white/10 border border-white/15 backdrop-blur-md') : 'w-8'
            }`}>
              <Icon
                className={`w-[22px] h-[22px] transition-all duration-300 ${
                  isActive && isVeil ? 'text-veil-green drop-shadow-[0_0_8px_currentColor]' :
                  isActive ? 'text-neon-purple text-glow-purple drop-shadow-[0_0_8px_currentColor]' :
                  isVeil ? 'text-green-500/80' : 'text-gray-400'
                }`}
              />
            </span>
            {/* Medium round 13 (VIS-B06): label colours pass 4.5:1 on the bar; round 5 makes them 11 px. */}
            <span className={`max-w-full truncate text-[11px] leading-[1.2] pb-px font-semibold transition-colors duration-300 ${
              isActive && isVeil ? 'text-veil-green' :
              isActive ? 'text-neon-purple-text' :
              isVeil ? 'text-green-400' : 'text-gray-400'
            }`}>
              {tab.name}
            </span>
            {isActive && (
              <span
                aria-hidden="true"
                data-testid="tab-active-line"
                className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] w-6 rounded-full ${isVeil ? 'bg-veil-green' : 'bg-gradient-to-r from-[#00F0FF] to-[#B026FF]'}`}
              />
            )}
          </Link>
        )
      })}
    </nav>
  );
}
