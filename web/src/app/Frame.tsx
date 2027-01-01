import { POLICY_TITLES, type PolicyId } from "@kajal/content";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { useContent } from "@/features/content/contentStore";
import { Mark, Wordmark } from "@/shared/Logo";

/** Pages that start with a blue top. The menu on them is white on blue until it scrolls onto paper. */
const isBlue = (path: string) => /^\/(work|learn|shop|about|contact)?\/?$/.test(path);

export function Frame() {
  const { site, products } = useContent(), { pathname } = useLocation();
  const [open, setOpen] = useState(false), [away, setAway] = useState(false), button = useRef<HTMLButtonElement>(null), main = useRef<HTMLElement>(null);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) { setLastPath(pathname); setOpen(false); }
  // Pages added since the last build have no HTML file of their own, so the address for Google is set here too
  useEffect(() => { document.querySelector("link[rel=canonical]")?.setAttribute("href", location.origin + (pathname.replace(/\/$/, "") || "/")); }, [pathname]);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else main.current?.focus({ preventScroll: true }); }, [pathname]);
  useEffect(() => { const look = () => setAway(scrollY > 40); look(); addEventListener("scroll", look, { passive: true }); return () => removeEventListener("scroll", look); }, []);
  useEffect(() => {
    if (!open) return;
    const keys = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    addEventListener("keydown", keys); document.documentElement.style.overflow = "hidden";
    return () => { removeEventListener("keydown", keys); document.documentElement.style.overflow = ""; };
  }, [open]);

  const links = [["/work", "Work"], ["/learn", "Learn"], ...(products.length > 0 ? [["/shop", "Shop"]] : []), ["/about", "About"], ["/contact", "Contact"]] as [string, string][];
  const dark = open || away || isBlue(pathname);
  const social = ([["YouTube", site.youtube], ["Instagram", site.instagram], ["LinkedIn", site.linkedin], ["Behance", site.behance]] as const).filter(([, url]) => url);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-k bg-sun px-4 py-3 font-semibold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to the content</a>
      <header className={`fixed inset-x-0 top-0 z-40 transition-colors ${dark ? "on-dark text-paper" : "text-blue"} ${open || away ? "bg-blue" : ""}`}>
        <div className="wrap flex h-18 items-center justify-between gap-6">
          <Link to="/" aria-label={`${site.name}, home page`} className="flex items-center gap-2.5"><Mark className="h-7.5" /><Wordmark className="h-[1.35rem] translate-y-0.5 sm:h-6" /></Link>
          <nav aria-label="Main" className="hidden gap-8 text-lg font-medium md:flex">{links.map(([to, text]) => <NavLink key={to} to={to} className="decoration-2 underline-offset-8 hover:underline aria-[current=page]:underline">{text}</NavLink>)}</nav>
          <button ref={button} type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="min-h-11 text-lg font-semibold md:hidden">{open ? "Close" : "Menu"}</button>
        </div>
        <nav id="menu" aria-label="Menu" hidden={!open} className="h-[calc(100svh-4.5rem)] bg-blue md:hidden"><div className="wrap flex flex-col gap-3 pt-8">{links.map(([to, text]) => <NavLink key={to} to={to} className="text-5xl font-semibold tracking-[-0.035em] aria-[current=page]:text-sun">{text}</NavLink>)}</div></nav>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="outline-none"><Outlet /></main>
      <footer className="on-dark bg-ink text-paper">
        <div className="wrap pt-14 pb-8 lg:pt-20">
          <Wordmark className="w-full" />
          <div className="mt-12 flex flex-wrap justify-between gap-x-12 gap-y-6">
            <ul className="flex flex-wrap gap-x-7 gap-y-2 text-lg">{social.map(([name, url]) => <li key={name}><a href={url} className="link">{name}</a></li>)}</ul>
            <ul className="flex flex-wrap gap-x-7 gap-y-2 text-haze">{(Object.keys(POLICY_TITLES) as PolicyId[]).map(id => <li key={id}><Link to={`/${id}`} className="hover:underline">{POLICY_TITLES[id]}</Link></li>)}{products.length > 0 && <li><Link to="/orders" className="hover:underline">Find your order</Link></li>}</ul>
          </div>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  );
}
