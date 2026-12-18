import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FiBell, FiX } from "react-icons/fi";
import { api } from "../api";

export default function Inbox({ session }) {
    const key = JSON.stringify(["cc-read",session.role,session.institutionId,session.userId,session.username]);
    const [read, setRead] = useState(() => {
        try { return new Set(JSON.parse(sessionStorage.getItem(key) || "[]")); }
        catch { return new Set(); }
    });
    const [items, setItems] = useState([]);
    const [open, setOpen] = useState(false);
    const [error, setError] = useState(false);
    const load = useCallback(async signal => {
        try {
            const data = await api("aa", "/aa/notifications", { signal });
            if (!signal.aborted) { setItems(Array.isArray(data) ? data : []); setError(false); }
        } catch { if (!signal.aborted) setError(true); }
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        let loading = false;
        const refresh = async () => {
            if (loading || document.hidden) return;
            loading = true;
            try { await load(controller.signal); }
            finally { loading = false; }
        };
        const escape = e => { if (e.key === "Escape") setOpen(false); };
        const timer = setTimeout(refresh, open ? 0 : 1200);
        const interval = setInterval(refresh, 60000);
        window.addEventListener("keydown", escape);
        return () => { clearTimeout(timer); clearInterval(interval); window.removeEventListener("keydown", escape); controller.abort(); };
    }, [load, open]);
    function mark(keys) {
        const next = [...new Set([...read, ...keys])].slice(-200);
        setRead(new Set(next));
        try { sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* In-memory state remains available. */ }
    }
    const count = items.filter(item => !read.has(item.key)).length;
    return <>
        <button className="cc-inbox-toggle relative shrink-0 p-2" aria-label={"Notifications, " + count + " unread"} aria-expanded={open} onClick={() => setOpen(!open)}>
            <FiBell size={18} />{count > 0 && <span className="absolute -top-1 -right-1 rounded-full bg-orange-900 text-white text-xs px-1">{count}</span>}
        </button>
        {open && createPortal(<aside aria-label="Notifications" className="cc-inbox fixed top-16 right-2 z-[999] w-[min(370px,95vw)] max-h-[75vh] overflow-auto rounded-xl bg-white text-slate-800 shadow-xl border border-slate-200 p-4">
            <div className="flex justify-between items-center"><strong>Notifications</strong>
                <button aria-label="Close notifications" onClick={() => setOpen(false)}><FiX /></button></div>
            <button className="text-sm my-3 text-orange-900" onClick={() => mark(items.map(i => i.key))}>Mark all as read</button>
            {error && <p role="alert">Unable to refresh. Updates retry every minute.</p>}
            {!items.length && !error && <p>No recent updates.</p>}
            {[...items].sort((a,b) => Number(read.has(a.key))-Number(read.has(b.key))).map(item =>
                <a className="block border-t border-slate-100 py-3 break-words hover:bg-slate-50" key={item.key} href={item.destination}
                    onClick={event => {
                        mark([item.key]);
                        setOpen(false);
                        if (item.destination.startsWith("/aa/dashboard") && window.location.pathname === "/aa/dashboard") {
                            event.preventDefault();
                            window.history.replaceState(null, "", item.destination);
                            window.location.reload();
                        }
                    }}>
                    <span className={read.has(item.key) ? "text-slate-600" : "font-semibold text-emerald-900"}>
                        {item.status.replaceAll("_"," ").toLowerCase()}</span>
                    <small className="block break-all">{item.reference}</small>
                </a>)}
        </aside>, document.body)}
    </>;
}
