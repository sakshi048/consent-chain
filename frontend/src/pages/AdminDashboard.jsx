import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { clearSession, getSession } from "../session";
import PortalShell from "../components/layout/PortalShell";
import { BankLogo } from "../components/BankBrand";
import "./AdminDashboard.css";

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
const date = (value) => {
  if (!value) return "—";
  const text = String(value);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? new Date(Number(text.slice(0, 4)), Number(text.slice(5, 7)) - 1, Number(text.slice(8, 10)))
    : new Date(value);
  return parsed.toLocaleString();
};
const mask = (value) => value ? `••••${String(value).slice(-4)}` : "—";

function userName(user) {
  return user?.name || user?.username || (user?.id ? `User ${user.id}` : "—");
}

const workflowColumns = [
  { label: "Request", render: (row) => display(row.requestId) },
  { label: "FIU / FIP", render: (row) => `${display(row.fiuId)} / ${display(row.fipId)}` },
  { label: "Status", render: (row) => display(row.status) },
  { label: "Attempts", render: (row) => display(row.fulfillmentAttempts) },
  { label: "Last attempt", render: (row) => date(row.lastAttemptAt) },
  { label: "Exception", render: (row) => display(row.lastError) },
];

function Table({ columns, rows, emptyMessage }) {
  if (!rows.length) return <p className="p-6 text-sm text-slate-500">{emptyMessage}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>{columns.map((column) => <th className="px-4 py-3 font-semibold" key={column.label}>{column.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, index) => (
            <tr className="hover:bg-slate-50" key={row.id ?? row.consentId ?? `${index}`}>
              {columns.map((column) => <td className="px-4 py-3 text-slate-700" key={column.label}>{column.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminDatabaseDashboard() {
  const navigate = useNavigate();
  const session = getSession();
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

  useEffect(() => { refresh(); }, [refresh]);

  const activeConsents = useMemo(() => data.consents.filter((consent) =>
    ["APPROVED", "ACTIVE"].includes(String(consent.status || "").toUpperCase())
  ).length, [data.consents]);
  const exceptions = useMemo(() => data.workflows.filter((item) => item.status === "FULFILLMENT_FAILED" || item.lastError), [data.workflows]);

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
      title: "Users from database",
      columns: [
        { label: "ID", render: (row) => display(row.id) },
        { label: "Name", render: userName },
        { label: "Username", render: (row) => display(row.username) },
        { label: "Email", render: (row) => display(row.email) },
        { label: "Role", render: (row) => display(row.role) },
        { label: "Created", render: (row) => date(row.createdAt) },
      ],
      rows: data.users,
    },
    accounts: {
      title: "Linked bank accounts from database",
      columns: [
        { label: "Owner", render: (row) => userName(row.user) },
        { label: "Bank", render: (row) => <span className="admin-bank-cell"><BankLogo name={row.bankName} className="admin-bank-logo" />{display(row.bankName)}</span> },
        { label: "Account", render: (row) => mask(row.accountNumber) },
        { label: "IFSC", render: (row) => display(row.ifsc) },
        { label: "Status", render: (row) => display(row.status) },
        { label: "Linked", render: (row) => date(row.linkedAt) },
      ],
      rows: data.accounts,
    },
    consents: {
      title: "Consents from database",
      columns: [
        { label: "Consent ID", render: (row) => display(row.consentId) },
        { label: "Request ID", render: (row) => display(row.requestId) },
        { label: "User", render: (row) => userName(row.user) },
        { label: "FIU ID", render: (row) => display(row.fiuId) },
        { label: "Purpose", render: (row) => display(row.purpose) },
        { label: "Status", render: (row) => display(row.status) },
        { label: "Created", render: (row) => date(row.createdAt) },
        { label: "Expires", render: (row) => date(row.expiresAt) },
      ],
      rows: data.consents,
    },
    auditLogs: {
      title: "Audit logs from database",
      columns: [
        { label: "Time", render: (row) => date(row.timestamp) },
        { label: "User", render: (row) => display(row.username || row.userId) },
        { label: "Action", render: (row) => display(row.action) },
        { label: "Description", render: (row) => display(row.description) },
      ],
      rows: data.auditLogs,
    },
    blockchainAudit: {
      title: "Blockchain audit outbox events",
      columns: [
        { label: "Recorded", render: (row) => date(row.recordedAt) },
        { label: "Consent ID", render: (row) => display(row.consentId) },
        { label: "Event", render: (row) => display(row.eventType) },
        { label: "Submission status", render: (row) => display(row.status) },
        { label: "Transaction hash", render: (row) => row.transactionHash ? <code className="block max-w-64 truncate text-xs" title={row.transactionHash}>{row.transactionHash}</code> : "—" },
        { label: "Attempts", render: (row) => display(row.attempts) },
        { label: "Last error", render: (row) => display(row.lastError) },
      ],
      rows: data.blockchainAudit,
    },
    workflows: {
      title: "Workflow execution and partner exceptions",
      columns: [
        { label: "Request", render: (row) => display(row.requestId) },
        { label: "FIU", render: (row) => display(row.fiuId) },
        { label: "FIP", render: (row) => display(row.fipId) },
        { label: "Data period", render: (row) => `${date(row.fromDate)} – ${date(row.toDate)}` },
        { label: "Status", render: (row) => ({ PENDING_CONSENT: "WAITING FOR AA CONSENT", CONSENT_APPROVED: "APPROVED · AWAITING AA ACCOUNT SELECTION", DATA_REQUESTED: "FULFILLMENT IN PROGRESS", DATA_RECEIVED: "DATA DELIVERED", FULFILLMENT_FAILED: "DELIVERY FAILED", REJECTED: "REJECTED" }[row.status] || display(row.status)) },
        { label: "Attempts", render: (row) => display(row.fulfillmentAttempts) },
        { label: "Last attempt", render: (row) => date(row.lastAttemptAt) },
        { label: "Exception", render: (row) => display(row.lastError) },
      ],
      rows: data.workflows,
    },
    partnerOperations: {
      title: "Partner synchronization and remediation",
      columns: [
        { label: "Operation", render: (row) => display(row.operationType) },
        { label: "Reference", render: (row) => display(row.referenceId) },
        { label: "Institution", render: (row) => display(row.institutionId) },
        { label: "State", render: (row) => display(row.status) },
        { label: "Attempts", render: (row) => display(row.attempts) },
        { label: "Last attempt", render: (row) => date(row.lastAttemptAt) },
        { label: "Next attempt", render: (row) => date(row.nextAttemptAt) },
        { label: "Error", render: (row) => display(row.lastError) },
        { label: "Action", render: (row) => <button type="button" disabled={row.status !== "FAILED" || retryingId === row.id} onClick={() => retryPartnerOperation(row.id)} className="rounded border border-slate-300 px-3 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50">{retryingId === row.id ? "Queueing…" : "Retry"}</button> },
      ],
      rows: data.partnerOperations,
    },
    integrations: {
      title: "Partner connectivity and blockchain outbox health",
      columns: [
        { label: "Integration", render: (row) => display(row.type) },
        { label: "Institution", render: (row) => display(row.institutionId) },
        { label: "Status", render: (row) => display(row.status) },
        { label: "Checked", render: (row) => date(row.checkedAt) },
        { label: "Operational detail", render: (row) => display(row.detail) },
      ],
      rows: data.integrations,
    },
  }[active];

  return (
    <PortalShell role="ADMIN" active={active} showRefreshButton={false} onNavSelect={(item) => setActive(item.key)} navItems={[
      { key: "overview", label: "Dashboard", iconName: "dashboard" },
      { key: "users", label: "Users & roles", iconName: "users" },
      { key: "workflows", label: "Workflow exceptions", iconName: "operations" },
      { key: "partnerOperations", label: "Partner sync retries", iconName: "operations" },
      { key: "integrations", label: "Integration health", iconName: "integrations" },
      { key: "auditLogs", label: "Audit logs", iconName: "audit" },
      { key: "blockchainAudit", label: "Blockchain audit", iconName: "audit" },
      { key: "accounts", label: "Linked accounts", iconName: "accounts" },
      { key: "consents", label: "Consents", iconName: "consents" },
    ]}>
      <div className="admin-workspace space-y-6">
        {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Could not load all admin data: {error}</div>}
        {active === "overview" && <header className="admin-page-heading"><div><p className="admin-kicker">PLATFORM OPERATIONS</p><h1>Admin dashboard</h1><p>Monitor ConsentChain workflows, integrations and audit activity.</p></div><button onClick={refresh} disabled={loading}>{loading ? "Loading…" : "Refresh data"}</button></header>}
        {active !== "overview" && <div className="admin-refresh-row"><button onClick={refresh} disabled={loading}>{loading ? "Loading…" : "Refresh data"}</button></div>}

        {active === "overview" ? (
          <>
            <section className="admin-metric-grid">
              {[
                ["Users", data.users.length],
                ["Linked accounts", data.accounts.length],
                ["Consents", data.consents.length],
                ["Active consents", activeConsents],
              ].map(([label, value]) => <article key={label} className="admin-metric-card"><p>{label}</p><strong>{loading ? "…" : value}</strong></article>)}
            </section>
            <section className="admin-operations-grid">
              <article className="admin-panel"><header><div><h2>Workflow exceptions</h2><p>Requests that need operational attention.</p></div><button onClick={() => setActive("workflows")}>View all</button></header><Table columns={workflowColumns} rows={[...exceptions].sort((a, b) => new Date(b.lastAttemptAt || 0) - new Date(a.lastAttemptAt || 0)).slice(0, 6)} emptyMessage={loading ? "Loading workflow state…" : "No workflow exceptions need attention."} /></article>
              <article className="admin-panel"><header><div><h2>Integration health</h2><p>Live status returned by the aggregator service.</p></div><button onClick={() => setActive("integrations")}>View all</button></header><div className="admin-health-list">{loading ? <p>Loading integration status…</p> : data.integrations.length === 0 ? <p>No integration health records are available.</p> : data.integrations.map((item, index) => <div className="admin-health-row" key={`${item.type}-${item.institutionId}-${index}`}><span><strong>{display(item.type)}</strong><small>{display(item.institutionId)}</small></span><b className={String(item.status).toUpperCase() === "HEALTHY" ? "is-healthy" : "is-unhealthy"}>{display(item.status)}</b></div>)}</div></article>
            </section>
            <section className="admin-panel">
              <header><div><h2>Recent audit activity</h2><p>Latest application actions recorded in the database.</p></div><button onClick={() => setActive("auditLogs")}>View all</button></header>
              <Table columns={currentForLogs(data.auditLogs)} rows={[...data.auditLogs].sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)).slice(0, 8)} emptyMessage={loading ? "Loading audit logs…" : "No audit records in the database."} />
            </section>
          </>
        ) : (
          <section className="admin-panel admin-dataset-panel">
            <header><div><h2>{current.title}</h2><p>{current.rows.length} records from the authenticated admin API.</p></div></header>
            <Table columns={current.columns} rows={current.rows} emptyMessage={loading ? "Loading database records…" : "No records in the database."} />
          </section>
        )}
        <p className="admin-data-note">Data is loaded from the authenticated aggregator admin API. This dashboard provides operational visibility; it does not edit or delete records.</p>
      </div>
    </PortalShell>
  );
}

function currentForLogs(logs) {
  return [
    { label: "Time", render: (row) => date(row.timestamp) },
    { label: "User", render: (row) => display(row.username || row.userId) },
    { label: "Action", render: (row) => display(row.action) },
    { label: "Description", render: (row) => display(row.description) },
  ];
}
