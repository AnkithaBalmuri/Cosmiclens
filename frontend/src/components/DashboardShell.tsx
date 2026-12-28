"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { RequireAuth } from "@/components/RequireAuth";
import { Brand, SpaceIcon, type SpaceIconName } from "@/components/SpaceIcon";
import { CosmicAtmosphere } from "@/components/CosmicAtmosphere";

const links: { slug: string; label: string; icon: SpaceIconName }[] = [
  { slug: "overview", label: "Overview", icon: "overview" },
  { slug: "explore", label: "Explore Space", icon: "explore" },
  { slug: "upload", label: "Upload & Analyse", icon: "upload" },
  { slug: "discoveries", label: "My Discoveries", icon: "discoveries" },
  { slug: "theories", label: "Theory Explorer", icon: "theory" },
  { slug: "updates", label: "Space Updates", icon: "updates" },
  { slug: "assistant", label: "Space Assistant", icon: "assistant" },
  { slug: "knowledge", label: "Knowledge Library", icon: "knowledge" },
  { slug: "research", label: "Research Library", icon: "research" },
];

function Shell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const matches = search.trim() ? links.filter(link => link.label.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 5) : [];
  const suggestions = [...matches.map(link => ({ label: link.label, href: `/dashboard/${link.slug}` })),
    ...(search.trim() ? [{ label: `Search knowledge for “${search.trim()}”`, href: `/dashboard/knowledge?q=${encodeURIComponent(search.trim())}` }] : [])];
  function chooseSuggestion(index: number) {
    const item = suggestions[index];
    if (!item) return;
    router.push(item.href); setSearchOpen(false); setActiveSuggestion(-1); setSearch("");
  }
  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = () => { setMobile(media.matches); if (!media.matches) setMenu(false); };
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  function toggleNavigation() { if (mobile) setMenu(!menu); else setCollapsed(!collapsed); }
  function submit(e: FormEvent) { e.preventDefault(); if (search.trim()) {
    chooseSuggestion(activeSuggestion >= 0 ? activeSuggestion : suggestions.length - 1); setMenu(false);
  } }
  return <div className={`dashboard-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
    <CosmicAtmosphere/>
    {menu && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMenu(false)}/>}
    <aside className={`space-sidebar ${menu ? "sidebar-open" : ""}`}>
      <Link href="/" onClick={() => setMenu(false)}><Brand /></Link>
      <p className="sidebar-label">Workspace</p>
      <nav aria-label="Workspace navigation">{links.map(link => <Link key={link.slug} href={`/dashboard/${link.slug}`}
        title={link.label} aria-label={link.label} aria-current={pathname.startsWith(`/dashboard/${link.slug}`) ? "page" : undefined}
        onClick={() => setMenu(false)} className={`sidebar-link ${pathname.startsWith(`/dashboard/${link.slug}`) ? "active" : ""}`}>
        <SpaceIcon name={link.icon} size={20}/><span>{link.label}</span></Link>)}
        <Link href="/account/profile" className="sidebar-link" title="Profile & Settings" aria-label="Profile & Settings" onClick={() => setMenu(false)}><SpaceIcon name="profile" size={20}/><span>Profile & Settings</span></Link>
      </nav>
      <div className="sidebar-user"><span className="avatar">{user?.display_name.charAt(0).toUpperCase()}</span><div><strong>{user?.display_name}</strong><small>Personal workspace</small></div></div>
    </aside>
    <div className="workspace-main">
      <header className="workspace-top"><button className="menu-toggle" aria-label="Toggle navigation" aria-expanded={mobile ? menu : !collapsed} onClick={toggleNavigation}><SpaceIcon name="menu"/></button>
        <form className="workspace-search" onSubmit={submit}
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) { setSearchOpen(false); setActiveSuggestion(-1); } }}>
          <span className="search-spark"><SpaceIcon name="spark" size={19}/></span>
          <input aria-label="Search CosmicLens" role="combobox" aria-autocomplete="list"
            aria-expanded={searchOpen && suggestions.length > 0} aria-controls="cosmic-search-options"
            aria-activedescendant={searchOpen && activeSuggestion >= 0 ? `cosmic-option-${activeSuggestion}` : undefined}
            placeholder="Search astronomy knowledge…" value={search}
            onFocus={() => setSearchOpen(true)} onChange={e => { setSearch(e.target.value); setSearchOpen(true); setActiveSuggestion(-1); }}
            onKeyDown={e => {
              if (e.key === "Escape") { setSearchOpen(false); setActiveSuggestion(-1); }
              if ((e.key === "ArrowDown" || e.key === "ArrowUp") && suggestions.length) {
                e.preventDefault(); setSearchOpen(true);
                setActiveSuggestion(i => e.key === "ArrowDown" ? (i + 1) % suggestions.length : (i <= 0 ? suggestions.length - 1 : i - 1));
              }
            }}/>
          <button type="submit">Search</button>
          {searchOpen && suggestions.length > 0 && <div className="search-suggestions" id="cosmic-search-options" role="listbox" aria-label="Search suggestions">
            {suggestions.map((item, i) => <button key={item.href} type="button" id={`cosmic-option-${i}`} role="option"
              aria-selected={activeSuggestion === i} onMouseDown={e => e.preventDefault()} onClick={() => chooseSuggestion(i)}>{item.label}</button>)}
          </div>}
        </form>
        <Link href="/account/profile" className="top-avatar" aria-label="Open profile">{user?.display_name.charAt(0).toUpperCase()}</Link>
      </header>
      <main className="workspace-content">{children}</main>
    </div>
  </div>;
}

export function DashboardShell({ children }: { children: ReactNode }) {
  return <RequireAuth><Shell>{children}</Shell></RequireAuth>;
}
