import React, { useEffect, useState } from 'react';
import { Home, Compass, PlaySquare, MessageCircle, User, Lock, Orbit, CalendarHeart } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useBottomTabsStore } from '../store/bottomTabsStore';

const FULL_SCREEN_PATHS = ['/promote'];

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
  if (FULL_SCREEN_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return null;
  // VEL-B03: a Veil chat, its invite sheet and its settings hide the bar too.
  if (hiddenByView) return null;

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
    <div className="md:hidden absolute bottom-0 left-0 right-0 glass-panel border-t-0 rounded-t-3xl pb-safe pt-2 px-1 flex items-stretch z-50">
      {tabs.map((tab) => {
        const isActive = path === tab.path;
        const Icon = tab.icon;
        const isVeil = tab.name === 'Veil';
        
        return (
          <Link key={tab.name} to={tab.path} aria-label={tab.name} className="flex-1 min-w-0 flex flex-col items-center gap-1 px-0.5 py-2">
            <Icon 
              className={`w-[22px] h-[22px] transition-all duration-300 ${
                isActive && isVeil ? 'text-veil-green drop-shadow-[0_0_8px_currentColor] scale-110' :
                isActive ? 'text-neon-purple text-glow-purple drop-shadow-[0_0_8px_currentColor] scale-110' : 
                isVeil ? 'text-green-500/80' : 'text-gray-500'
              }`} 
            />
            <span className={`max-w-full truncate text-[9px] leading-none font-medium transition-colors duration-300 ${
              isActive && isVeil ? 'text-veil-green' :
              isActive ? 'text-neon-purple' : 
              isVeil ? 'text-green-500/80' : 'text-gray-500'
            }`}>
              {tab.name}
            </span>
          </Link>
        )
      })}
    </div>
  );
}
