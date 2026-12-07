import { useCallback, useEffect, useState } from "react";
import { Check, Search, X } from "lucide-react";
import Layout from "../components/Layout";
import { useLanguage } from "../context/LanguageContext";
import { request } from "../lib/api";
import { asMoney } from "../lib/format";

export default function Admin() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("users");

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(false);

  const [selectedUser, setSelectedUser] = useState(null);
  const [editVault, setEditVault] = useState("");
  const [editSpot, setEditSpot] = useState("");
  const [editStatus, setEditStatus] = useState("Verified");
  const [saving, setSaving] = useState(false);

  const [withdrawals, setWithdrawals] = useState([]);
  const [wStatusFilter, setWStatusFilter] = useState("Pending");
  const [wLoading, setWLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: "1",
        limit: "20",
        ...(search ? { search } : {}),
        ...(statusFilter !== "All" ? { status: statusFilter } : {}),
      });
      const data = await request(`/api/admin/users?${query}`);
      setUsers(data?.users || []);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const fetchWithdrawals = useCallback(async () => {
    setWLoading(true);
    try {
      const query = new URLSearchParams(
        wStatusFilter !== "All" ? { status: wStatusFilter } : {}
      );
      const data = await request(`/api/admin/withdrawals?${query}`);
      setWithdrawals(Array.isArray(data) ? data : []);
    } catch {
      setWithdrawals([]);
    } finally {
      setWLoading(false);
    }
  }, [wStatusFilter]);

  useEffect(() => {
    if (activeTab === "users") {
      fetchUsers();
    } else {
      fetchWithdrawals();
    }
  }, [activeTab, fetchUsers, fetchWithdrawals]);

  const openUserModal = (u) => {
    setSelectedUser(u);
    setEditVault(String(u.balance ?? "0"));
    setEditSpot(String(u.spot_balance ?? "0"));
    setEditStatus(u.status || "Verified");
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSaving(true);
    try {
      await request(`/api/admin/users/${selectedUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          balance: Number(editVault),
          spot_balance: Number(editSpot || 0),
          status: editStatus,
        }),
      });
      setSelectedUser(null);
      await fetchUsers();
    } catch {
      // handled silently
    } finally {
      setSaving(false);
    }
  };

  const handleWithdrawalAction = async (id, action) => {
    try {
      await request(`/api/admin/withdrawals/${id}/${action}`, { method: "POST" });
      await fetchWithdrawals();
    } catch {
      // ignore
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-app-text">
            {t.nav.admin}
          </h1>

          <div className="inline-flex bg-app-surface border border-app-border/10 rounded-xl p-1 self-start">
            {[
              { id: "users", label: "Users" },
              { id: "withdrawals", label: "Withdrawals" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? "bg-app-panel text-app-text shadow-subtle"
                    : "text-app-muted hover:text-app-text"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>

        {activeTab === "users" ? (
          <section className="bg-app-panel border border-app-border/10 rounded-3xl p-5 shadow-subtle space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="relative sm:w-72">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted pointer-events-none"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search email or name..."
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl pl-9 pr-3 py-2 text-xs text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-app-surface border border-app-border/10 rounded-xl px-3 py-2 text-xs text-app-text focus:outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="Verified">Verified</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-app-border/10 text-app-muted uppercase">
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Vault Balance</th>
                    <th className="py-3 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-app-border/10">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-app-muted">
                        Loading...
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-app-surface/50">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-app-text">{u.display_name}</div>
                          <div className="text-app-muted">{u.email}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-app-surface border border-app-border/10 font-medium text-app-text">
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-app-text">
                          ${asMoney(u.balance)}
                        </td>
                        <td className="py-3.5 pl-4 text-right">
                          <button
                            type="button"
                            onClick={() => openUserModal(u)}
                            className="px-3 py-1 rounded-lg bg-nx-blue/10 text-nx-blue font-semibold hover:bg-nx-blue hover:text-white transition-colors"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="bg-app-panel border border-app-border/10 rounded-3xl p-5 shadow-subtle space-y-4">
            <div className="flex justify-end">
              <select
                value={wStatusFilter}
                onChange={(e) => setWStatusFilter(e.target.value)}
                className="bg-app-surface border border-app-border/10 rounded-xl px-3 py-2 text-xs text-app-text focus:outline-none"
              >
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="All">All</option>
              </select>
            </div>

            <div className="space-y-3">
              {wLoading ? (
                <div className="py-8 text-center text-xs text-app-muted">Loading...</div>
              ) : withdrawals.length === 0 ? (
                <div className="py-8 text-center text-xs text-app-muted">No withdrawal requests.</div>
              ) : (
                withdrawals.map((w) => (
                  <div
                    key={w.id}
                    className="p-4 rounded-2xl bg-app-surface border border-app-border/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-app-text">
                        {w.user_email} · ${asMoney(w.amount)} USDT
                      </div>
                      <div className="font-mono text-app-muted mt-0.5">{w.wallet_address}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-app-panel border border-app-border/10 font-medium text-app-text">
                        {w.status}
                      </span>
                      {w.status === "Pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleWithdrawalAction(w.id, "approve")}
                            className="p-2 rounded-lg bg-nx-gain/10 text-nx-gain hover:bg-nx-gain hover:text-white transition-colors"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleWithdrawalAction(w.id, "reject")}
                            className="p-2 rounded-lg bg-nx-loss/10 text-nx-loss hover:bg-nx-loss hover:text-white transition-colors"
                          >
                            <X size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </div>

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-app-panel border border-app-border/10 rounded-3xl w-full max-w-sm p-6 relative shadow-sheet">
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="absolute right-5 top-5 text-app-muted hover:text-app-text"
            >
              <X size={18} />
            </button>

            <h3 className="text-base font-semibold text-app-text mb-4">
              {selectedUser.display_name}
            </h3>

            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div>
                <label className="block text-app-muted mb-1">KYC Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3 py-2.5 text-app-text"
                >
                  <option value="Verified">Verified</option>
                  <option value="Pending">Pending</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-app-muted mb-1">Strategy Vault (USDT)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editVault}
                  onChange={(e) => setEditVault(e.target.value)}
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3 py-2.5 font-mono text-app-text"
                />
              </div>
              <div>
                <label className="block text-app-muted mb-1">Spot Balance (USDT)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editSpot}
                  onChange={(e) => setEditSpot(e.target.value)}
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3 py-2.5 font-mono text-app-text"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full bg-nx-blue text-white font-semibold py-2.5 rounded-xl mt-2"
              >
                {saving ? "..." : t.actions.save}
              </button>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
