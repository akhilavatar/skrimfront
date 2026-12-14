import { useState, useEffect } from 'react';
import { Message } from '../types';

export const useChatEnergy = (messages: Message[]) => {
  const [energy, setEnergy] = useState<number>(0); // 0 = calm, 100 = max energy

  // Worked out on the phone from how busy the chat is (it used to call a
  // server that doesn't exist, failing on every message).
  useEffect(() => {
    const twoMinsAgo = Date.now() - 120000;
    const recentCount = messages.filter((m: Message) => {
      const ts = Number((m as any).createdAt) || parseInt(m.id);
      return !isNaN(ts) && ts > twoMinsAgo;
    }).length;
    const newEnergy = Math.min(recentCount * 5, 100);
    setEnergy(prev => (newEnergy > prev ? newEnergy : prev));
  }, [messages]);

  useEffect(() => {
    // Decay over time:
    const decay = setInterval(() => {
      setEnergy(e => Math.max(e - 1, 0));
    }, 3000);

    return () => clearInterval(decay);
  }, []);

  return energy;
};

// Also export energy level helper
export const getEnergyLevel = (energy: number) => {
   if (energy <= 10) return 0;
   if (energy <= 30) return 1;
   if (energy <= 50) return 2;
   if (energy <= 75) return 3;
   return 4;
};
