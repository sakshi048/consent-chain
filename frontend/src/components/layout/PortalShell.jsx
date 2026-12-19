import Inbox from "../Inbox";
import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import {
  FiActivity, FiBriefcase, FiFileText, FiGrid,
  FiLayers, FiLink2, FiLogOut, FiRefreshCw, FiShield, FiUser, FiUsers,
  FiMenu, FiX, FiPause, FiPlay,
} from "react-icons/fi";
import { clearSession, getSession } from "../../session";
import ConsentChainLogo from "../ConsentChainLogo";
import AdminMark from "../AdminMark";
import UserMark from "../UserMark";
import { BankLogo } from "../BankBrand";
import { hasBankBrand } from "../bankBrandUtils";
import "./portal.css";
import "./workspace.css";
import PortalArt from "./PortalArt";
import "./identity.css";

const iconMap = {
  dashboard: FiGrid,
  consents: FiLayers,
  accounts: FiLink2,
  audit: FiShield,
  requests: FiFileText,
  integrations: FiActivity,
  users: FiUsers,
  profile: FiUser,
  operations: FiBriefcase,
};

const roleNames = { USER: "Account Aggregator", FIU: "Financial Information User", FIP: "Financial Information Provider", ADMIN: "Platform administration" };

export default function PortalShell({ role, active = "dashboard", pageTitle, navItems, onNavSelect, children, showSidebarNote = true, showRefreshButton = true, compactNav = false }) {
  const navigate = useNavigate();
  const motionKey = role === "ADMIN" ? "admin-grid-paused" : role === "FIU" ? "fiu-streams-paused" : "aa-streams-paused";
  const motionName = role === "ADMIN" ? "background grid" : "data streams";
  const [streamsPaused, setStreamsPaused] = useState(() => {
    if (role === "FIP") return false;
    try { return localStorage.getItem(motionKey) === "true"; }
    catch { return false; }
  });
  function toggleStreams() {
    setStreamsPaused(!streamsPaused);
    try { localStorage.setItem(motionKey, String(!streamsPaused)); }
    catch { /* In private mode the setting can stay local to the current page. */ }
  }
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuButton = useRef(null);
  const sidebar = useRef(null);
  useEffect(() => {
    if (!mobileNavOpen) return;
    const trigger = menuButton.current;
    sidebar.current?.querySelector('[aria-current="page"]')?.focus();
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      trigger?.focus();
    };
  }, [mobileNavOpen]);

  const session = getSession();
  const initials = (session?.name || session?.username || role || "C").slice(0, 1).toUpperCase();
  const institutionLabel = session?.institutionId || session?.username;
  const institutionRole = role === "FIP" || role === "FIU";
  const recognizedInstitution = institutionRole && hasBankBrand(institutionLabel);

  const signOut = () => {
    clearSession();
    navigate("/login", { replace: true });
  };

  return (
    <div className={`portal-shell portal-shell-${String(role).toLowerCase()} ${compactNav ? "portal-shell-compact-nav" : ""} ${mobileNavOpen ? "mobile-nav-open" : ""}`}>
      {!compactNav && mobileNavOpen && <button className="portal-nav-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      {!compactNav && <aside ref={sidebar} id="workspace-nav" className="portal-sidebar">
        <Link className="portal-brand" to={role === "USER" ? "/aa/dashboard" : role === "ADMIN" ? "/admin" : `/${role.toLowerCase()}/dashboard`} aria-label="ConsentChain home">
          <ConsentChainLogo dark size="sidebar" />
        </Link>
        <div className="portal-workspace-label">{role === "ADMIN" ? "Administration" : "Workspace"}</div>
        <nav className="portal-nav" aria-label={`${roleNames[role]} navigation`}>
          {navItems.map((item) => {
            const Icon = item.icon || iconMap[item.iconName] || FiGrid;
            const isActive = active === item.key;
            const content = <><Icon aria-hidden="true" /><span>{item.label}</span>{item.count > 0 && <em>{item.count}</em>}</>;
            return item.onClick || onNavSelect ? (
              <button key={item.key} className={`portal-nav-item ${isActive ? "is-active" : ""}`} aria-current={isActive ? "page" : undefined} aria-label={item.label} title={item.label} onClick={() => { (item.onClick || onNavSelect)(item); setMobileNavOpen(false); }}>{content}</button>
            ) : (
              <a key={item.key} className={`portal-nav-item ${isActive ? "is-active" : ""}`} aria-current={isActive ? "page" : undefined} aria-label={item.label} title={item.label} href={item.href || "#"} onClick={() => setMobileNavOpen(false)}>{content}</a>
            );
          })}
        </nav>
        <div className="portal-sidebar-bottom">
          {showSidebarNote && <div className="portal-security-note"><FiShield /><span>Consent stays explicit.<br />Every share is traceable.</span></div>}
          <button aria-label="Sign out" className="portal-nav-item portal-signout" onClick={signOut}><FiLogOut /><span>Sign out</span></button>
          <div className="portal-version">Academic sandbox</div>
        </div>
      </aside>}
      <section className="portal-workspace">
        {role !== "FIP" && <PortalArt paused={streamsPaused} styleName={{ USER: "Data Streams", ADMIN: "Mesh Grid", FIU: "Data Streams" }[role]} />}
        <header className="portal-topbar">
          <div className="portal-topbar-leading">{compactNav && <Link className="portal-topbar-brand" to={`/${role.toLowerCase()}/dashboard`} aria-label="ConsentChain home"><ConsentChainLogo dark size="compact" /></Link>}{!compactNav && <button ref={menuButton} aria-controls="workspace-nav" aria-expanded={mobileNavOpen} className="portal-menu-button" type="button" aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"} onClick={() => setMobileNavOpen((open) => !open)}>{mobileNavOpen ? <FiX /> : <FiMenu />}</button>}<div className="portal-breadcrumb"><span>ConsentChain</span><b>/</b><strong>{pageTitle || roleNames[role] || role}</strong></div></div>
          <div className="portal-topbar-actions">
            {role !== "FIP" && <button type="button" className="portal-icon-button customer-motion"
              onClick={toggleStreams} aria-label={(streamsPaused ? "Play " : "Pause ") + motionName}
              title={(streamsPaused ? "Play " : "Pause ") + motionName}>
              {streamsPaused ? <FiPlay /> : <FiPause />}
            </button>}
            {session && <Inbox key={session.role + session.username} session={session} />}
            {showRefreshButton && <button className="portal-icon-button" type="button" aria-label="Refresh current page" onClick={() => window.location.reload()}><FiRefreshCw /></button>}
            {institutionRole && compactNav
              ? <div className="portal-institution-profile">{recognizedInstitution ? <BankLogo name={institutionLabel} className="portal-bank-logo" /> : <strong className="portal-institution-name" title={institutionLabel}>{institutionLabel}</strong>}<button className="portal-direct-signout" aria-label="Sign out" type="button" onClick={signOut}><FiLogOut /><span>Sign out</span></button></div>
              : institutionRole
              ? recognizedInstitution
                ? <BankLogo name={institutionLabel} className="portal-bank-logo" />
                : <div className="portal-institution-identity"><strong>{session?.username || session?.institutionId || role}</strong><small>{session?.institutionId || role} · {role}</small></div>
              : <div className="portal-user-menu">{role === "ADMIN" ? <AdminMark className="portal-admin-avatar" size={34} /> : role === "USER" ? <UserMark className="portal-user-mark" size={34} /> : <span className="portal-avatar">{initials}</span>}<span><strong>{session?.name || session?.username || role}</strong><small>{session?.institutionId || (role === "USER" ? "Customer" : "Administrator")}</small></span></div>}
          </div>
        </header>
        {compactNav && <nav className="portal-top-nav" aria-label={`${roleNames[role]} navigation`}>{navItems.map((item) => { const Icon = item.icon || iconMap[item.iconName] || FiGrid; return item.href ? <Link key={item.key} className={`portal-top-nav-item ${active === item.key ? "is-active" : ""}`} to={item.href} aria-current={active === item.key ? "page" : undefined}><Icon aria-hidden="true" /><span>{item.label}</span>{item.count > 0 && <em>{item.count}</em>}</Link> : <button key={item.key} type="button" className={`portal-top-nav-item ${active === item.key ? "is-active" : ""}`} onClick={() => (item.onClick || onNavSelect)?.(item)}><Icon aria-hidden="true" /><span>{item.label}</span>{item.count > 0 && <em>{item.count}</em>}</button>; })}</nav>}
        <div className="portal-page-content">{children}</div>
      </section>
    </div>
  );
}
