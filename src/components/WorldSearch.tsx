import { searchDiscover } from "../lib/discoverApi";
import { formatCount, WORLD_CATEGORIES, worldInCategory } from "../constants/worldCategories";
import { COLORS } from '../constants/colors';
import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Search, X, Flame, ChevronDown, Check, Clock, MapPin, Tag, Bookmark } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useWorlds } from "../hooks/useWorldMembership";
import { getRecentWorldSearches, addRecentWorldSearch, removeRecentWorldSearch, clearRecentWorldSearches } from "../lib/worldRound9";

const TRENDING_SEARCHES = [
  "Gaming tournaments",
  "Study with me",
  "Bollywood fans",
  "Startup founders",
];

// "Active"/"Trending"/"New" filters had no data behind them and did nothing.
const QUICK_FILTERS = ["All", "Free", "💎 Paid"];

// Medium round 7 (WLD-B12): city and language filters and "Most active"
// were removed — Worlds have no city, language or activity data, so those
// options quietly changed nothing. Category chips use the shared list and
// match the World's category whatever its case.
const INTEREST_FILTERS = WORLD_CATEGORIES.slice(0, 7).map((c) => ({ label: `${c.emoji} ${c.label}`, value: c.id }));
const SORT_OPTIONS = ["Most members", "Newest", "Most relevant"];

const escapeRegExp = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const inAnyCategory = (category: string | null | undefined, ids: string[]) =>
  ids.some((id) => {
    const meta = WORLD_CATEGORIES.find((c) => c.id === id);
    return meta ? worldInCategory(category, meta) : false;
  });

export function WorldSearch({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { communities: allWorlds = [] } = useWorlds();
  // Round 9 (WLD-I10): the last 5 searches, kept on this phone.
  const [savedSearches, setSavedSearches] = useState<string[]>([]);
  const hydrate = () => setSavedSearches(getRecentWorldSearches());
  const addSearch = (q: string) => setSavedSearches(addRecentWorldSearch(q));
  const removeSearch = (q: string) => setSavedSearches(removeRecentWorldSearch(q));
  const clearAll = () => { clearRecentWorldSearches(); setSavedSearches([]); };
  // Round 9 (WLD-I10): quick chips for Joined, Public and Voice live.
  const [onlyJoined, setOnlyJoined] = useState(false);
  const [onlyPublic, setOnlyPublic] = useState(false);
  const [onlyLive, setOnlyLive] = useState(false);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // Interest filter chips
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);

  // Advanced filters
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSize, setSelectedSize] = useState<string>("Any size");
  const [selectedSort, setSelectedSort] = useState<string>("Most members");

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      hydrate();
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery("");
      setDebouncedQuery("");
    }
  }, [isOpen]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSaveSearch = (q: string) => {
    if (!q.trim()) return;
    addSearch(q);
  };

  const handleSearchTerm = (term: string) => {
    setQuery(term);
    addSearch(term);
  };

  const toggleInterest = (value: string) => {
    setSelectedInterests(prev =>
      prev.includes(value) ? prev.filter(i => i !== value) : [...prev, value]
    );
  };

  const isFilterActive = () =>
    activeFilter !== "All" ||
    selectedCategories.length > 0 ||
    selectedSize !== "Any size" ||
    selectedInterests.length > 0 ||
    onlyJoined || onlyPublic || onlyLive ||
    selectedSort !== "Most members";

  const activeAdvancedFilterCount =
    (selectedCategories.length > 0 ? 1 : 0) +
    (selectedSize !== "Any size" ? 1 : 0) +
    (selectedSort !== "Most members" ? 1 : 0);

  const clearAdvancedFilters = () => {
    setOnlyJoined(false);
    setOnlyPublic(false);
    setOnlyLive(false);
    setSelectedCategories([]);
    setSelectedSize("Any size");
    setSelectedSort("Most members");
  };

  const filteredWorlds = useMemo(() => {
    let result = allWorlds;
    const lowerQ = debouncedQuery.trim().toLowerCase();
    if (lowerQ) {
      result = result.filter(
        w => w.name.toLowerCase().includes(lowerQ) || (w.description && w.description.toLowerCase().includes(lowerQ))
      );
    }
    if (activeFilter === "Free") result = result.filter(w => !w.paid);
    if (activeFilter === "💎 Paid") result = result.filter(w => w.paid);
    if (selectedInterests.length > 0) result = result.filter(w => inAnyCategory(w.category, selectedInterests));
    if (onlyJoined) result = result.filter(w => w.joined);
    if (onlyPublic) result = result.filter(w => !w.isPrivate);
    if (onlyLive) result = result.filter(w => !!w.voiceLive);
    if (selectedCategories.length > 0) result = result.filter(w => inAnyCategory(w.category, selectedCategories));
    if (selectedSize === "Small (< 1k members)") result = result.filter(w => w.members < 1000);
    if (selectedSize === "Medium (1k - 10k)") result = result.filter(w => w.members >= 1000 && w.members <= 10000);
    if (selectedSize === "Large (10k+)") result = result.filter(w => w.members > 10000);
    if (selectedSort === "Most members") result = [...result].sort((a, b) => b.members - a.members);
    else if (selectedSort === "Newest") {
      const t = (w: any) => (w.createdAt ? Date.parse(w.createdAt) || 0 : 0);
      result = [...result].sort((a, b) => t(b) - t(a));
    } else if (selectedSort === "Most relevant" && lowerQ) {
      // Name starts with the words first, then name contains them, then description only.
      const score = (w: any) => {
        const n = w.name.toLowerCase();
        return n.startsWith(lowerQ) ? 0 : n.includes(lowerQ) ? 1 : 2;
      };
      result = [...result].sort((a, b) => score(a) - score(b) || b.members - a.members);
    }
    return result;
  }, [allWorlds, debouncedQuery, activeFilter, selectedCategories, selectedSize, selectedInterests, selectedSort, onlyJoined, onlyPublic, onlyLive]);

  // Real people search (it used to list three made-up accounts).
  const [filteredMembers, setFilteredMembers] = useState<{ id: string; username: string; displayName: string | null; avatarUrl: string | null }[]>([]);
  useEffect(() => {
    const q = debouncedQuery.trim();
    if (q.length < 2) { setFilteredMembers([]); return; }
    let alive = true;
    searchDiscover(q, { limit: 5 })
      .then((r) => {
        if (!alive) return;
        setFilteredMembers(
          (r.users ?? [])
            .filter((u) => !!u.username)
            .map((u) => ({ id: u.userId, username: u.username as string, displayName: u.displayName, avatarUrl: u.avatarUrl })),
        );
      })
      .catch(() => alive && setFilteredMembers([]));
    return () => { alive = false; };
  }, [debouncedQuery]);

  const renderHighlighted = (text: string, highlight: string) => {
    if (!highlight.trim()) return <>{text}</>;
    const regex = new RegExp(`(${escapeRegExp(highlight)})`, "gi");
    const parts = text.split(regex);
    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === highlight.toLowerCase() ? <span key={i} className="text-neon-purple-2">{part}</span> : <span key={i}>{part}</span>
        )}
      </>
    );
  };

  const getAtmosphereColor = (atm: string) => {
    switch (atm) {
      case "nebula": return COLORS.primary.neonPurple;
      case "solar": return COLORS.semantic.warning;
      case "ocean": return COLORS.semantic.info;
      case "crimson": return COLORS.semantic.error;
      default: return COLORS.primary.neonPurpleGradient;
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black z-40 pointer-events-auto"
        onClick={onClose}
      />

      <div className="fixed inset-0 z-50 flex flex-col pointer-events-none">
        <motion.div
          initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-[#0A0A14] w-full flex flex-col border-b border-white/5 pointer-events-auto max-h-[90vh]"
        >
          {/* Search Bar */}
          <div className="px-4 py-3 flex items-center gap-3">
            <div className="relative flex-1 group">
              <div className="absolute inset-0 bg-gradient-to-r from-neon-purple-2 to-neon-purple rounded-xl blur-[2px] opacity-20 group-focus-within:opacity-50 transition-opacity" />
              <div className="relative bg-skrim-surface-2 rounded-xl flex items-center px-4 h-12 shadow-lg">
                <Search size={18} className="text-skrim-muted" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSaveSearch(query)}
                  placeholder="Search worlds, people..."
                  className="bg-transparent flex-1 text-white text-[15px] outline-none px-3 placeholder:text-skrim-muted"
                />
                {query && (
                  <button aria-label="Close" onClick={() => setQuery("")} className="text-skrim-muted hover:text-white p-1">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
            <button onClick={onClose} className="text-white hover:text-neon-purple font-medium text-sm px-2">
              Cancel
            </button>
          </div>

          {/* Quick Filters */}
          <div className="px-4 pb-2 flex items-center gap-2 overflow-x-auto hide-scrollbar whitespace-nowrap">
            {QUICK_FILTERS.map(f => (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-all border ${activeFilter === f ? "bg-gradient-to-r from-neon-purple-2 to-neon-purple text-white border-transparent" : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white"}`}
              >
                {f}
              </button>
            ))}
            {([["Joined", onlyJoined, setOnlyJoined], ["Public", onlyPublic, setOnlyPublic], ["🎙️ Voice live", onlyLive, setOnlyLive]] as [string, boolean, (v: boolean) => void][]).map(([label, on, set]) => (
              <button
                key={label}
                onClick={() => set(!on)}
                aria-pressed={on}
                className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-all border ${on ? "bg-neon-purple-2/20 border-neon-purple-2 text-white" : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white"}`}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => setShowMoreFilters(true)}
              className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-all border flex items-center gap-1 ${activeAdvancedFilterCount > 0 ? "bg-neon-purple-2/20 border-neon-purple-2 text-white" : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              More filters <ChevronDown size={14} />
              {activeAdvancedFilterCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded text-[10px] bg-neon-purple text-white">{activeAdvancedFilterCount}</span>
              )}
            </button>
          </div>

          {/* Interest Filter Chips */}
          <div className="px-4 pb-3 flex items-center gap-2 overflow-x-auto hide-scrollbar whitespace-nowrap">
            <Tag size={13} className="text-skrim-muted shrink-0" />
            {INTEREST_FILTERS.map(({ label, value }) => {
              const active = selectedInterests.includes(value);
              return (
                <button
                  key={value}
                  onClick={() => toggleInterest(value)}
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-all border ${active ? "bg-neon-purple-2/20 border-neon-purple-2 text-white" : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:border-white/30"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto px-4 pb-6 min-h-[300px]">
            {!debouncedQuery && !isFilterActive() ? (
              <div className="py-4 space-y-6">
                {/* Saved Searches */}
                {savedSearches.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-[12px] font-bold text-skrim-muted uppercase tracking-wider flex items-center gap-1.5">
                        <Clock size={12} /> Recent searches
                      </h3>
                      <button onClick={clearAll} className="text-neon-purple-2 text-[12px] font-bold hover:text-neon-purple">
                        Clear all
                      </button>
                    </div>
                    <div className="flex flex-col gap-1">
                      {savedSearches.map(r => (
                        <div
                          key={r}
                          className="flex items-center justify-between py-2 group cursor-pointer"
                          onClick={() => handleSearchTerm(r)}
                        >
                          <div className="flex items-center gap-3 text-white/80 group-hover:text-white transition-colors">
                            <Clock size={16} className="text-skrim-muted" />
                            <span className="text-[15px]">{r}</span>
                          </div>
                          <button aria-label="Close"
                            onClick={e => { e.stopPropagation(); removeSearch(r); }}
                            className="text-skrim-muted hover:text-white p-1"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Trending Searches */}
                <div>
                  <h3 className="text-[12px] font-bold text-skrim-muted uppercase tracking-wider mb-2">
                    Trending Searches
                  </h3>
                  <div className="flex flex-col gap-1">
                    {TRENDING_SEARCHES.map(t => (
                      <div
                        key={t}
                        className="flex items-center py-2.5 group cursor-pointer"
                        onClick={() => handleSearchTerm(t)}
                      >
                        <div className="flex items-center gap-3 text-white/80 group-hover:text-white transition-colors">
                          <Flame size={16} className="text-skrim-warning" />
                          <span className="text-[15px]">{t}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-2 space-y-6">
                {filteredWorlds.length === 0 && filteredMembers.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <span className="text-5xl mb-4">🌌</span>
                    <h3 className="text-white text-lg font-bold mb-2">
                      {debouncedQuery ? `No worlds found for "${debouncedQuery}"` : "No worlds match your filters."}
                    </h3>
                    <p className="text-skrim-muted text-sm mb-6 max-w-[250px]">
                      {debouncedQuery ? "Try a different name or explore categories." : "Try clearing filters to see more results."}
                    </p>
                    {debouncedQuery ? (
                      <button
                        onClick={() => { setQuery(""); setActiveFilter("All"); setOnlyJoined(false); setOnlyPublic(false); setOnlyLive(false); }}
                        className="px-6 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-bold text-sm transition-all"
                      >
                        Explore All Worlds ↓
                      </button>
                    ) : (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setShowMoreFilters(true)}
                          className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-bold text-sm transition-all"
                        >
                          Adjust Filters
                        </button>
                        <button
                          onClick={clearAdvancedFilters}
                          className="px-5 py-2.5 rounded-xl bg-neon-purple-2/20 border border-neon-purple-2/30 hover:bg-neon-purple-2/30 text-white font-bold text-sm transition-all"
                        >
                          Clear Filters
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {filteredWorlds.length > 0 && (
                      <div>
                        <h3 className="text-[12px] font-bold text-skrim-muted uppercase tracking-wider mb-3">
                          Worlds ({filteredWorlds.length})
                        </h3>
                        <div className="flex flex-col gap-3">
                          {filteredWorlds.map((world, i) => (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                              key={world.id}
                              onClick={() => { if (debouncedQuery.trim()) addSearch(debouncedQuery); onClose(); navigate(`/world/${world.id}`); }}
                              className="flex items-center p-3 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors cursor-pointer group"
                            >
                              <div
                                className="w-12 h-12 rounded-xl flex items-center justify-center text-[16px] font-bold shadow-lg mr-3 transform group-hover:scale-105 transition-all text-white border border-white/10"
                                style={{ background: `linear-gradient(to bottom right, ${getAtmosphereColor(world.atmosphere)}40, transparent)` }}
                              >
                                {world.initials}
                              </div>
                              <div className="flex-1">
                                <h4 className="text-white font-bold text-[15px]">{renderHighlighted(world.name, debouncedQuery)}</h4>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-skrim-muted text-[12px]">{world.category}</span>
                                  <span className="text-skrim-muted text-[12px]">•</span>
                                  <span className="text-skrim-muted text-[12px]">{formatCount(world.members ?? 0)} members</span>
                                </div>
                              </div>
                              <button className={`px-4 py-1.5 rounded-full text-[12px] font-bold transition-all ${world.joined ? "bg-white/10 text-white" : "bg-neon-purple-2 text-white hover:bg-neon-purple"}`}>
                                {world.joined ? "Joined ✓" : "Join →"}
                              </button>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    )}

                    {filteredMembers.length > 0 && (
                      <div className="mt-6">
                        <h3 className="text-[12px] font-bold text-skrim-muted uppercase tracking-wider mb-3">
                          People ({filteredMembers.length})
                        </h3>
                        <div className="flex flex-col gap-3">
                          {filteredMembers.map((member, i) => (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: (i + filteredWorlds.length) * 0.03 }}
                              key={member.id}
                              onClick={() => { onClose(); navigate(`/profile/${member.username}`); }}
                              className="flex items-center p-3 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors cursor-pointer group"
                            >
                              {member.avatarUrl ? (
                                <img src={member.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover mr-3" />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-[#202030] flex items-center justify-center text-white font-bold text-[14px] border border-white/10 mr-3">
                                  {(member.displayName || member.username)[0]?.toUpperCase()}
                                </div>
                              )}
                              <div className="flex-1">
                                <h4 className="text-white font-bold text-[15px]">{renderHighlighted(member.displayName || member.username, debouncedQuery)}</h4>
                                <span className="text-skrim-muted text-[12px]">@{member.username}</span>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Advanced Filters Bottom Sheet */}
      <AnimatePresence>
        {showMoreFilters && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black z-[60] pointer-events-auto"
              onClick={() => setShowMoreFilters(false)}
            />
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-skrim-surface-3 border-t border-white/10 rounded-t-3xl z-[70] flex flex-col pointer-events-auto shadow-2xl"
            >
              <div className="flex items-center justify-between p-4 border-b border-white/5">
                <h3 className="text-white font-bold tracking-wider">FILTERS</h3>
                <button aria-label="Close" onClick={() => setShowMoreFilters(false)} className="text-skrim-muted hover:text-white p-2 bg-white/5 rounded-full">
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 pb-24 space-y-8">
                {/* Category */}
                <div>
                  <h4 className="text-[12px] font-bold text-skrim-muted uppercase tracking-wider mb-3">Category</h4>
                  <div className="flex flex-wrap gap-2">
                    {WORLD_CATEGORIES.map(c => {
                      const cat = `${c.emoji} ${c.label}`;
                      const simpleName = c.id;
                      const isSelected = selectedCategories.includes(simpleName);
                      return (
                        <button
                          key={cat}
                          onClick={() => {
                            if (isSelected) setSelectedCategories(selectedCategories.filter(c => c !== simpleName));
                            else setSelectedCategories([...selectedCategories, simpleName]);
                          }}
                          className={`px-4 py-2 rounded-xl text-[13px] font-bold transition-all border ${isSelected ? "bg-neon-purple-2/20 border-neon-purple-2 text-white shadow-[0_0_15px_rgba(123,47,247,0.2)]" : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white"}`}
                        >
                          {cat} {isSelected && <Check size={12} className="inline ml-1" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Size */}
                <div>
                  <h4 className="text-[12px] font-bold text-skrim-muted uppercase tracking-wider mb-3">Size</h4>
                  <div className="flex flex-col gap-3">
                    {["Any size", "Small (< 1k members)", "Medium (1k - 10k)", "Large (10k+)"].map(size => (
                      <label key={size} className="flex items-center gap-3 cursor-pointer group" onClick={() => setSelectedSize(size)}>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${selectedSize === size ? "border-neon-purple-2" : "border-skrim-muted group-hover:border-white"}`}>
                          {selectedSize === size && <div className="w-2.5 h-2.5 bg-neon-purple-2 rounded-full" />}
                        </div>
                        <span className={`text-[14px] ${selectedSize === size ? "text-white font-medium" : "text-skrim-muted group-hover:text-white"}`}>{size}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Sort By */}
                <div>
                  <h4 className="text-[12px] font-bold text-skrim-muted uppercase tracking-wider mb-3">Sort By</h4>
                  <div className="flex flex-col gap-3">
                    {SORT_OPTIONS.map(sort => (
                      <label key={sort} className="flex items-center gap-3 cursor-pointer group" onClick={() => setSelectedSort(sort)}>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${selectedSort === sort ? "border-neon-purple-2" : "border-skrim-muted group-hover:border-white"}`}>
                          {selectedSort === sort && <div className="w-2.5 h-2.5 bg-neon-purple-2 rounded-full" />}
                        </div>
                        <span className={`text-[14px] ${selectedSort === sort ? "text-white font-medium" : "text-skrim-muted group-hover:text-white"}`}>{sort}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="absolute bottom-0 left-0 right-0 p-4 bg-skrim-surface-3 border-t border-white/5 flex items-center gap-3">
                <button onClick={clearAdvancedFilters} className="flex-1 py-3.5 rounded-xl bg-white/5 text-white font-bold hover:bg-white/10 transition-colors">
                  Reset
                </button>
                <button
                  onClick={() => setShowMoreFilters(false)}
                  className="flex-[2] py-3.5 rounded-xl bg-gradient-to-r from-neon-purple-2 to-neon-purple text-white font-bold hover:brightness-110 active:scale-95 transition-all shadow-[0_0_20px_rgba(123,47,247,0.3)]"
                >
                  Apply Filters
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
