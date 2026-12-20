import SearchBox from "../components/SearchBox";
import RecordId from "../components/RecordId";
import ProofCheck from "../components/ProofCheck";
import RiskPanel from "../components/RiskPanel";
import ConsentTimeline from "../components/ConsentTimeline";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import PortalShell, { PortalTitle } from "../components/layout/PortalShell";
import { BankLogo } from "../components/BankBrand";
import { resolveBankBrand } from "../components/bankBrandUtils";
import { FiCheckCircle, FiRefreshCw, FiActivity, FiShieldOff, FiAlertTriangle, FiServer, FiArrowUpRight, FiDatabase, FiX } from "react-icons/fi";
import "./AdminDashboard.css";
import "./OperationsWorkspace.css";

const DATASETS = [
  { key: "users", label: "Users", endpoint: "/aa/admin/users" },
  { key: "accounts", label: "Linked accounts", endpoint: "/aa/admin/accounts" },
  { key: "consents", label: "Consents", endpoint: "/aa/admin/consents" },
  { key: "auditLogs", label: "Audit logs", endpoint: "/aa/admin/audit-logs" },
  { key: "blockchainAudit", label: "Blockchain audit", endpoint: "/aa/admin/blockchain-audit" },
  { key: "workflows", label: "Workflow operations", endpoint: "/aa/admin/workflows" },
  { key: "partnerOperations", label: "Partner sync retries", endpoint: "/aa/admin/partner-operations" },
  { key: "integrations", label: "Integration health", endpoint: "/aa/admin/integrations" },
];

const emptyData = () => ({ users: [], accounts: [], consents: [], auditLogs: [], blockchainAudit: [], workflows: [], partnerOperations: [], integrations: [] });
const display = (value) => value === null || value === undefined || value === "" ? "—" : String(value);
const statusBadge = (value, label = value) => {
  const state = String(value || "UNKNOWN").toUpperCase();
  const tone = /^(ACTIVE|APPROVED|LINKED|HEALTHY|SUCCEEDED|DELIVERED|SUBMITTED|DATA_RECEIVED|CONSENT_APPROVED)$/.test(state) ? "is-success"
    : /PENDING|QUEUED|RETRY|IN_PROGRESS|WAITING/.test(state) ? "is-warning"
      : /FAILED|REJECTED|REVOKED|EXPIRED|ERROR|UNHEALTHY/.test(state) ? "is-danger" : "is-neutral";
  return <span className={`admin-value-badge ${tone}`}>{display(label).replaceAll("_", " ")}</span>;
};
const date = (value) => {
  if (!value) return "—";
  const text = String(value);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? new Date(Number(text.slice(0, 4)), Number(text.slice(5, 7)) - 1, Number(text.slice(8, 10)))
    : new Date(value);
  if (Number.isNaN(parsed.getTime())) return text;
  const day = parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  return text.length === 10 ? day : day + " · " + parsed.toLocaleTimeString("en-GB");
};
const mask = (value) => value ? `••••${String(value).slice(-4)}` : "—";

function HistoryCell({ consentId }) {
  const [expanded, setExpanded] = useState(false);
  return consentId ? <details onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>Activity</summary>
    {expanded && <ConsentTimeline consentId={consentId} />}
  </details> : "—";
}

function userName(user) {
  return user?.name || user?.username || (user?.id ? `User ${user.id}` : "—");
}

const sectionCopy = {
  overview: "Admin Dashboard",
  users: "Users & Roles",
  workflows: "Request activity",
  partnerOperations: "Partner Sync Retries",
  integrations: "Integration Health",
  auditLogs: "Audit Logs",
  blockchainAudit: "Blockchain Audit",
  accounts: "Linked Accounts",
  consents: "Consents",
};


// Only index information visible in this view. Account search uses the masked suffix.
const searchBy = {
  users: ["Role", "ID, name or username", r => [r.id, userName(r), r.username], r => r.role],
  accounts: ["Status", "Owner, bank or last four", r => [userName(r.user), r.bankName, mask(r.accountNumberLastFour)]],
  consents: ["Status", "ID, user, FIU or purpose", r => [r.consentId, r.requestId, userName(r.user), r.fiuId, r.purpose]],
  workflows: ["Status", "Request, FIU or FIP", r => [r.requestId, r.fiuId, r.fipId]],
  partnerOperations: ["State", "Operation, reference or institution", r => [r.operationType, r.referenceId, r.institutionId]],
  integrations: ["Status", "Service or institution", r => [r.type, r.institutionId, r.detail]],
  auditLogs: ["Action", "User, action or description", r => [r.username || r.userId, r.action, r.description], r => r.action],
  blockchainAudit: ["Status", "Consent, event or transaction", r => [r.consentId, r.eventType, r.transactionHash]],
};

const isActiveConsent = row => ["APPROVED", "ACTIVE"].includes(String(row.status || "").toUpperCase());

function RecordPanel({ section, dataset, loading, initialFilter }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(initialFilter);
  const [label, hint, fields, group = row => row.status] = searchBy[section];
  const options = [...new Set(dataset.rows.map(group).filter(Boolean))].sort();
  const needle = query.trim().toLowerCase().replaceAll("_", " ");
  const rows = dataset.rows.filter(row => (!filter || (filter === "ACTIVE_CONSENTS" ? isActiveConsent(row) : group(row) === filter)) &&
    (!needle || fields(row).join(" ").toLowerCase().replaceAll("_", " ").includes(needle)));
  const filtered = Boolean(query || filter);
  return <section className="admin-panel admin-dataset-panel">
    <header>
      <div><h2>{dataset.title}</h2>
        <p role="status">{loading ? "Loading records…" : filtered ? `${rows.length} of ${dataset.rows.length} records` :
          `${rows.length} ${rows.length === 1 ? "record" : "records"}`}</p>
      </div>
      <div className="ops-controls">
        <SearchBox label={`Search by ${hint}`} placeholder={hint} value={query} onChange={setQuery} />
        <select aria-label={`Filter by ${label}`} value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">All {label === "Status" ? "statuses" : label.toLowerCase() + "s"}</option>
          {filter && !options.includes(filter) && <option value={filter}>{filter.replaceAll("_"," ")}</option>}
          {options.map(option => <option key={option} value={option}>{option.replaceAll("_"," ")}</option>)}
        </select>
        {filtered && <button type="button" title="Clear filters" aria-label="Clear filters"
          onClick={() => { setQuery(""); setFilter(""); }}><FiX /></button>}
      </div>
    </header>
    <Table columns={dataset.columns} rows={rows} emptyMessage={loading ? "Loading records…" :
      filtered ? "No matching records. Clear the filters to see all records." : "No records available."} />
  </section>;
}

function Table({ columns, rows, emptyMessage }) {
  if (!rows.length) return <p className="ops-empty"><FiDatabase aria-hidden="true" />{emptyMessage}</p>;
  return (
    <div className="overflow-x-auto ops-scroll">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>{columns.map((column) => <th className="px-4 py-3 font-semibold" key={column.label}>{column.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, index) => (
            <tr className="hover:bg-slate-50" key={row.id ?? row.requestId ?? `${row.consentId || "record"}-${index}`}>
              {columns.map((column) => <td className="px-4 py-3 text-slate-700" data-label={column.label} key={column.label}>{column.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminDatabaseDashboard() {
  const [initialFilter, setInitialFilter] = useState("");
  const [active, setActive] = useState("overview");
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryingId, setRetryingId] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled(DATASETS.map(async ({ key, endpoint }) => {
      const rows = await api("aa", endpoint);
      if (!Array.isArray(rows)) throw new Error(`Unexpected response from ${endpoint}`);
      return [key, rows];
    }));
    const next = emptyData();
    const failures = [];
    for (const result of results) {
      if (result.status === "fulfilled") next[result.value[0]] = result.value[1];
      else failures.push(result.reason?.message || "A database request failed");
    }
    setData(next);
    if (failures.length) setError(failures.join("; "));
    setLoading(false);
  }, []);

  // This effect starts asynchronous API reads to populate the initial dashboard.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, [refresh]);

  const activeConsents = useMemo(() => data.consents.filter(isActiveConsent).length, [data.consents]);

  const retryPartnerOperation = async (id) => {
    setRetryingId(id);
    setError("");
    try {
      await api("aa", `/aa/admin/partner-operations/${id}/retry`, { method: "POST" });
      await refresh();
    } catch (e) {
      setError(e.message || "Could not queue the retry");
    } finally {
      setRetryingId(null);
    }
  };

  const current = {
    users: {
      title: "Registered users",
      columns: [
        { label: "ID", render: (row) => display(row.id) },
        { label: "Name", render: row => <span className="ops-person"><b aria-hidden="true">{userName(row).slice(0,1).toUpperCase()}</b>{userName(row)}</span> },
        { label: "Username", render: (row) => display(row.username) },
        { label: "Role", render: (row) => <span className={`admin-value-badge ${String(row.role).toUpperCase() === "ADMIN" ? "is-copper" : "is-success"}`}>{display(row.role)}</span> },
        { label: "Created", render: (row) => date(row.createdAt) },
      ],
      rows: data.users,
    },
    accounts: {
      title: "Linked bank accounts",
      columns: [
        { label: "Owner", render: (row) => userName(row.user) },
        { label: "Bank", render: (row) => <span className="admin-bank-cell">
          <BankLogo name={row.bankName} className="admin-bank-logo" />
          {resolveBankBrand(row.bankName)?.id !== "ICICI" && display(row.bankName)}
        </span> },
        { label: "Account", render: (row) => mask(row.accountNumberLastFour) },
        { label: "Status", render: (row) => statusBadge(row.status) },
        { label: "Linked", render: (row) => date(row.linkedAt) },
      ],
      rows: data.accounts,
    },
    consents: {
      title: "Consent records",
      columns: [
        { label: "Consent ID", render: (row) => <RecordId value={row.consentId} /> },
        { label: "Request ID", render: (row) => <RecordId value={row.requestId} /> },
        { label: "User", render: (row) => userName(row.user) },
        { label: "FIU ID", render: (row) => display(row.fiuId) },
        { label: "Purpose", render: (row) => display(row.purpose) },
        { label: "Status", render: (row) => statusBadge(row.status) },
        { label: "Created", render: (row) => date(row.createdAt) },
        { label: "Expires", render: (row) => date(row.expiresAt) },
      ],
      rows: data.consents,
    },
    auditLogs: {
      title: "Activity records",
      columns: [
        { label: "Time", render: (row) => date(row.timestamp) },
        { label: "User", render: (row) => display(row.username || row.userId) },
        { label: "Action", render: (row) => <span className="ops-event">{display(row.action).replaceAll("_", " ")}</span> },
        { label: "Description", render: (row) => display(row.description) },
      ],
      rows: data.auditLogs,
    },
    blockchainAudit: {
      title: "Blockchain audit outbox events",
      columns: [
        { label: "Event", render: row => <div className="ops-event-info">
          <strong>{display(row.eventType).replaceAll("_", " ")}</strong>
          <small>{date(row.recordedAt)}</small>
        </div> },
        { label: "Consent ID", render: (row) => <RecordId value={row.consentId} /> },
        { label: "Integrity", render: row => <ProofCheck key={row.consentId + row.eventType} consentId={row.consentId} eventType={row.eventType} /> },
        { label: "Submission", render: (row) => statusBadge(row.status) },
        { label: "Transaction hash", render: (row) => <RecordId value={row.transactionHash} /> },
        { label: "Attempts", render: (row) => display(row.attempts) },
        { label: "Last error", render: (row) => display(row.lastError) },
      ],
      rows: data.blockchainAudit,
    },
    workflows: {
      title: "Data requests and delivery history",
      columns: [
        { label: "Request", render: (row) => <RecordId value={row.requestId} /> },
        { label: "FIU", render: (row) => display(row.fiuId) },
        { label: "FIP", render: (row) => display(row.fipId) },
        { label: "Data period", render: (row) => `${date(row.fromDate)} – ${date(row.toDate)}` },
        { label: "Status", render: (row) => statusBadge(row.status, { PENDING_CONSENT: "WAITING FOR AA CONSENT", CONSENT_APPROVED: "CONSENT APPROVED", DATA_REQUESTED: "FULFILLMENT IN PROGRESS", DATA_RECEIVED: "DATA DELIVERED", FULFILLMENT_FAILED: "DELIVERY FAILED", REJECTED: "REJECTED" }[row.status] || display(row.status)) },
        { label: "Timeline", render: row => <HistoryCell consentId={row.consentId} /> },
        { label: "Attempts", render: (row) => display(row.fulfillmentAttempts) },
        { label: "Last attempt", render: (row) => date(row.lastAttemptAt) },
        { label: "Exception", render: (row) => display(row.lastError) },
      ],
      rows: data.workflows,
    },
    partnerOperations: {
      title: "Partner synchronization and remediation",
      columns: [
        { label: "Operation", render: (row) => display(row.operationType).replaceAll("_", " ") },
        { label: "Reference", render: (row) => <RecordId value={row.referenceId} /> },
        { label: "Institution", render: (row) => display(row.institutionId) },
        { label: "State", render: (row) => statusBadge(row.status) },
        { label: "Attempts", render: (row) => display(row.attempts) },
        { label: "Retry schedule", render: row => <div className="ops-times">
          <span>Last · {date(row.lastAttemptAt)}</span>
          <span>Next · {date(row.nextAttemptAt)}</span>
        </div> },
        { label: "Error", render: (row) => display(row.lastError) },
        { label: "Action", render: (row) => <button type="button" disabled={row.status !== "FAILED" || retryingId === row.id} onClick={() => retryPartnerOperation(row.id)} className="admin-retry-button disabled:cursor-not-allowed disabled:opacity-50">{retryingId === row.id ? "Queueing…" : "Retry"}</button> },
      ],
      rows: data.partnerOperations,
    },
    integrations: {
      title: "Partner connectivity and blockchain outbox health",
      columns: [
        { label: "Integration", render: (row) => display(row.type) },
        { label: "Institution", render: (row) => display(row.institutionId) },
        { label: "Status", render: (row) => statusBadge(row.status) },
        { label: "Checked", render: (row) => date(row.checkedAt) },
        { label: "Operational detail", render: (row) => display(row.detail) },
      ],
      rows: data.integrations,
    },
  }[active];
  const pageTitle = sectionCopy[active] || sectionCopy.overview;

  return (
    <PortalShell role="ADMIN" active={active} pageTitle={pageTitle} showRefreshButton={false} onNavSelect={(item) => { setInitialFilter(""); setActive(item.key); }} navItems={[
      { key: "overview", label: "Dashboard", iconName: "dashboard" },
      { key: "users", label: "Users & roles", iconName: "users" },
      { key: "accounts", label: "Linked accounts", iconName: "accounts" },
      { key: "consents", label: "Consents", iconName: "consents" },
      { key: "workflows", label: "Request activity", iconName: "operations" },
      { key: "partnerOperations", label: "Partner sync retries", iconName: "partnerOperations" },
      { key: "integrations", label: "Integration health", iconName: "integrations" },
      { key: "auditLogs", label: "Audit logs", iconName: "auditLogs" },
      { key: "blockchainAudit", label: "Blockchain audit", iconName: "blockchainAudit" },
    ]}>
      <div className="admin-workspace" data-overview={active === "overview"} data-section={active}>
        {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Could not load all admin data: {error}</div>}
        <header className="admin-page-heading"><PortalTitle section={active}>{pageTitle}</PortalTitle><button onClick={refresh} disabled={loading}><FiRefreshCw aria-hidden="true" />{loading ? "Loading…" : "Refresh data"}</button></header>

        {active === "overview" ? (
          <>
            <section className="admin-metric-grid">
              {[
                ["Active Consents", activeConsents, FiCheckCircle, "consents", "ACTIVE_CONSENTS", "View active consents"],
                ["Institutions in Requests", new Set(data.workflows.flatMap(r => [r.fipId, r.fiuId]).filter(Boolean)).size, FiServer, "workflows", "", "Explore request activity"],
                ["Data Delivered", data.workflows.filter(r => r.status === "DATA_RECEIVED").length, FiActivity, "workflows", "DATA_RECEIVED", "View deliveries"],
                ["Revoked Consents", data.consents.filter(c => c.status === "REVOKED").length, FiShieldOff, "consents", "REVOKED", "View revocations"],
                ["Failed Partner Operations", data.partnerOperations.filter(op => op.status === "FAILED").length, FiAlertTriangle, "partnerOperations", "FAILED", "Review failures"],
              ].map(([label, value, Icon, section, filter, link], index) => (
                <button type="button" key={label} className={`admin-metric-card tone-${index}`}
                    onClick={() => { setInitialFilter(filter); setActive(section); }} title={`Open ${sectionCopy[section]}`} aria-label={`${label}, ${loading ? "loading" : value}. Open ${sectionCopy[section]}`}>
                  <span className="admin-metric-icon"><Icon aria-hidden="true" /></span>
                  <div><p>{label}</p><strong>{loading ? <span className="cc-skeleton" /> : value}</strong></div>
                  <span className="metric-link">{link}<FiArrowUpRight aria-hidden="true" /></span>
                </button>
              ))}
            </section>
          </>
        ) : (
          <>
            <RecordPanel key={active + initialFilter} initialFilter={initialFilter} section={active} dataset={current} loading={loading} />
            {active === "auditLogs" && <RiskPanel data={data} open={setActive} />}
          </>
        )}
      </div>
    </PortalShell>
  );
}
