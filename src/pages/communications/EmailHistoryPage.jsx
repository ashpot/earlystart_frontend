import React, { useCallback, useEffect, useState } from "react";
import {
  FaSearch,
  FaRedo,
  FaChevronLeft,
  FaChevronRight,
  FaEnvelope,
  FaEye,
  FaSyncAlt,
  FaTimes,
} from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { BASE_URL } from "../../config";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";

const API_URL = `${BASE_URL}/api/v1/rest-auth/communications`;

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatLabel = (value) => {
  if (!value) return "—";

  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const statusStyles = {
  SENT: "bg-emerald-50 text-emerald-700",
  PENDING: "bg-amber-50 text-amber-700",
  PROCESSING: "bg-blue-50 text-blue-700",
  FAILED: "bg-red-50 text-red-700",
  SKIPPED: "bg-gray-100 text-gray-600",
};

const initialStats = {
  total: 0,
  sent: 0,
  pending: 0,
  failed: 0,
  delivery_rate: 0,
};

export default function EmailHistoryPage() {
  const { token } = useAuth();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(initialStats);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
  search: "",
  status: "",
  recipient: "",
  template_name: "",
  date_from: "",
  date_to: "",
});

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    count: 0,
    next: null,
    previous: null,
  });

  const [selectedLog, setSelectedLog] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [processingId, setProcessingId] = useState(null);

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((previous) => !previous);
  }, []);

  const getHeaders = useCallback(
    () => ({
      Authorization: `Token ${token}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    }),
    [token]
  );

  const loadStats = useCallback(async () => {
    if (!token) return;

    setStatsLoading(true);

    try {
      const response = await fetch(`${API_URL}/email-logs/stats/`, {
        headers: getHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Unable to load email statistics (HTTP ${response.status}).`);
      }

      const result = await response.json();
      setStats({ ...initialStats, ...result });
    } catch (err) {
      console.error("Email statistics error:", err);
    } finally {
      setStatsLoading(false);
    }
  }, [token, getHeaders]);

  const loadHistory = useCallback(async () => {
    if (!token) {
      setError("Your session could not be found. Please sign in again.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: "20",
      });

      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });

      const response = await fetch(
        `${API_URL}/email-logs/?${params.toString()}`,
        { headers: getHeaders() }
      );

      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? "You do not have permission to view email history."
            : `Unable to load email history (HTTP ${response.status}).`
        );
      }

      const result = await response.json();

      setLogs(result.results || []);
      setPagination({
        count: result.count ?? 0,
        next: result.next ?? null,
        previous: result.previous ?? null,
      });
    } catch (err) {
      console.error("Email history error:", err);
      setError(err.message || "Unable to load email history.");
    } finally {
      setLoading(false);
    }
  }, [token, page, filters, getHeaders]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const applyFilters = (e) => {
    e.preventDefault();

    setPage(1);
    setFilters((previous) => ({
      ...previous,
      search: searchInput.trim(),
    }));
  };

  const updateFilter = (name, value) => {
    setPage(1);
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const clearFilters = () => {
    setSearchInput("");
    setPage(1);
    setFilters({
  search: "",
  status: "",
  recipient: "",
  template_name: "",
  date_from: "",
  date_to: "",
});
  };

  const refreshPage = async () => {
    await Promise.all([loadHistory(), loadStats()]);
  };

  const openDetails = async (log) => {
    setSelectedLog(log);
    setDetailLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/email-logs/${log.id}/`, {
        headers: getHeaders(),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to load delivery details.");
      }

      setSelectedLog(result);
    } catch (err) {
      setError(err.message || "Unable to load delivery details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const retryEmail = async (log) => {
    const confirmed = window.confirm(
      `Retry sending "${log.subject}" to ${log.recipient}?`
    );

    if (!confirmed) return;

    setProcessingId(log.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/email-logs/${log.id}/retry/`,
        {
          method: "POST",
          headers: getHeaders(),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to retry this email.");
      }

      setSuccess(result.message || "Email queued for retry.");
      await Promise.all([loadHistory(), loadStats()]);

      if (selectedLog?.id === log.id) {
        setSelectedLog(null);
      }
    } catch (err) {
      setError(err.message || "Unable to retry email.");
    } finally {
      setProcessingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(pagination.count / 20));

  const statCards = [
  { label: "Total emails", value: stats.total },
  { label: "Sent", value: stats.sent },
  { label: "Pending", value: stats.pending },
  { label: "Failed", value: stats.failed },
];

  return (
    <div className="min-h-screen bg-gray-50">
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden overflow-y-auto border-r border-gray-100 bg-white transition-[width] duration-300 md:block ${
          isSidebarCollapsed ? "w-20" : "w-60"
        }`}
      >
        {isSidebarCollapsed ? (
          <CollapsedSidebar
            toggleSidebar={toggleSidebar}
            isSidebarCollapsed={isSidebarCollapsed}
          />
        ) : (
          <Sidebar
            toggleSidebar={toggleSidebar}
            isSidebarCollapsed={isSidebarCollapsed}
          />
        )}
      </aside>

      <div
        className={`min-h-screen min-w-0 transition-[margin] duration-300 ${
          isSidebarCollapsed ? "md:ml-20" : "md:ml-60"
        }`}
      >
        <DashboardNavbar
          toggleSidebar={toggleSidebar}
          isSidebarCollapsed={isSidebarCollapsed}
        />

        <main className="w-full px-4 py-6 sm:px-6 lg:px-8">
          {/* Heading */}
          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-indigo-600">
                Communications
              </p>
              <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
                Email History
              </h1>
              <p className="mt-2 text-sm text-gray-500">
                Monitor email deliveries, review failures and retry unsuccessful
                messages.
              </p>
            </div>

            <button
              type="button"
              onClick={refreshPage}
              disabled={loading || statsLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              <FaRedo className={loading || statsLoading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {/* Messages */}
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"
            >
              <span>{error}</span>
              <button type="button" onClick={() => setError("")}>
                <FaTimes />
              </button>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-700"
            >
              <span>{success}</span>
              <button type="button" onClick={() => setSuccess("")}>
                <FaTimes />
              </button>
            </div>
          )}

          {/* Statistics */}
          <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {statCards.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
              >
                <p className="text-xs text-gray-500">{item.label}</p>
                <h3 className="mt-2 text-2xl font-bold text-gray-900">
                  {statsLoading ? "—" : item.value}
                </h3>
              </div>
            ))}
          </div>

          {/* Delivery rate */}
          <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-gray-700">
                  Delivery rate
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Percentage of recorded deliveries successfully sent.
                </p>
              </div>
              <p className="text-2xl font-bold text-emerald-600">
                {statsLoading
                  ? "—"
                  : `${Number(stats.delivery_rate || 0).toFixed(1)}%`}
              </p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(0, Number(stats.delivery_rate || 0))
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* Filters */}
          <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <form
              onSubmit={applyFilters}
              className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
            >
              <div className="xl:col-span-2">
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Search email history
                </label>
                <div className="relative">
                  <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search recipient, subject or campaign..."
                    className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Delivery status
                </label>
                <select
                  value={filters.status}
                  onChange={(e) => updateFilter("status", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">All statuses</option>
                  <option value="SENT">Sent</option>
                  <option value="PENDING">Pending</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="FAILED">Failed</option>
                  <option value="SKIPPED">Skipped</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Recipient email
                </label>
                <input
                  type="text"
                  value={filters.recipient}
                  onChange={(e) => updateFilter("recipient", e.target.value)}
                  placeholder="Enter email address"
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Date from
                </label>
                <input
                  type="date"
                  value={filters.date_from}
                  onChange={(e) => updateFilter("date_from", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Date to
                </label>
                <input
                  type="date"
                  value={filters.date_to}
                  min={filters.date_from || undefined}
                  onChange={(e) => updateFilter("date_to", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                    Email template
                </label>
                <input
                    type="text"
                    value={filters.template_name}
                    onChange={(e) => updateFilter("template_name", e.target.value)}
                    placeholder="e.g. new_registration_email"
                    className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                />
                </div>

              <div className="flex items-end gap-2 md:col-span-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <FaSearch />
                  Search
                </button>

                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Clear filters
                </button>
              </div>
            </form>
          </section>

          {/* History table */}
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
              <div>
                <h2 className="font-bold text-gray-900">
                  Delivery records
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {pagination.count} delivery record(s) found
                </p>
              </div>
            </div>

            {loading ? (
              <div className="space-y-4 p-6">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-14 animate-pulse rounded-lg bg-gray-100"
                  />
                ))}
              </div>
            ) : logs.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                        <th className="px-6 py-4">Recipient / Subject</th>
                        <th className="px-6 py-4">Email type</th>
                        <th className="px-6 py-4">Campaign</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4">Created</th>
                        <th className="px-6 py-4">Sent at</th>
                        <th className="px-6 py-4">Actions</th>
                    </tr>
                    </thead>

                  <tbody className="divide-y divide-gray-100">
  {logs.map((log) => (
    <tr key={log.id} className="transition hover:bg-gray-50">
      <td className="px-6 py-4">
        <p className="font-semibold text-gray-900">
          {log.recipient}
        </p>
        <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
          {log.subject}
        </p>
      </td>

      <td className="px-6 py-4">
        <p className="max-w-[200px] break-words text-xs text-gray-600">
          {log.template_name || "—"}
        </p>
      </td>

      <td className="px-6 py-4">
        {log.campaign_name ? (
          <div>
            <p className="font-medium text-gray-700">
              {log.campaign_name}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {log.campaign_email_name || "Campaign email"}
            </p>
          </div>
        ) : (
          <span className="text-xs text-gray-400">
            Not campaign-related
          </span>
        )}
      </td>

      <td className="px-6 py-4">
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            statusStyles[log.status] ||
            "bg-gray-100 text-gray-600"
          }`}
        >
          {formatLabel(log.status)}
        </span>

        {log.error_message && (
          <p className="mt-1 max-w-[180px] truncate text-xs text-red-500">
            {log.error_message}
          </p>
        )}
      </td>

      <td className="px-6 py-4 text-gray-500">
        {formatDate(log.created_at)}
      </td>

      <td className="px-6 py-4 text-gray-500">
        {formatDate(log.sent_at)}
      </td>

      <td className="px-6 py-4">
        <button
          type="button"
          title="View email details"
          onClick={() => openDetails(log)}
          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
        >
          <FaEye />
        </button>
      </td>
    </tr>
  ))}
</tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-2xl text-indigo-500">
                  <FaEnvelope />
                </div>
                <h3 className="font-semibold text-gray-900">
                  No email records found
                </h3>
                <p className="mt-2 max-w-sm text-sm text-gray-500">
                  There are no delivery records matching your search or filters.
                </p>
              </div>
            )}

            {/* Pagination */}
            {!loading && pagination.count > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-4">
                <p className="text-xs text-gray-500">
                  Showing {Math.min((page - 1) * 20 + 1, pagination.count)}
                  {" – "}
                  {Math.min(page * 20, pagination.count)}
                  {" of "}
                  {pagination.count}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!pagination.previous}
                    onClick={() => setPage((previous) => previous - 1)}
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <FaChevronLeft size={11} />
                    Previous
                  </button>

                  <span className="px-2 text-sm font-semibold text-gray-700">
                    {page} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={!pagination.next}
                    onClick={() => setPage((previous) => previous + 1)}
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <FaChevronRight size={11} />
                  </button>
                </div>
              </div>
            )}
          </section>

          <footer className="mt-8 pb-4 text-center text-xs text-gray-400">
            Earlystart Communications
          </footer>
        </main>
      </div>

      {/* Delivery details modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedLog(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delivery-details-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2
                  id="delivery-details-title"
                  className="font-bold text-gray-900"
                >
                  Delivery details
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Record #{selectedLog.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <FaTimes />
              </button>
            </div>

            {detailLoading ? (
              <div className="space-y-4 p-6">
                <div className="h-5 animate-pulse rounded bg-gray-100" />
                <div className="h-5 animate-pulse rounded bg-gray-100" />
                <div className="h-5 animate-pulse rounded bg-gray-100" />
              </div>
            ) : (
              <div className="space-y-5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm text-gray-500">Delivery status</span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      statusStyles[selectedLog.status] ||
                      "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {formatLabel(selectedLog.status)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                    ["Recipient", selectedLog.recipient],
                    ["Subject", selectedLog.subject],
                    ["Template", selectedLog.template_name],
                    ["Status", formatLabel(selectedLog.status)],
                    ["Campaign", selectedLog.campaign_name],
                    ["Campaign email", selectedLog.campaign_email_name],
                    ["Campaign delivery ID", selectedLog.campaign_delivery_id],
                    ["Created at", formatDate(selectedLog.created_at)],
                    ["Sent at", formatDate(selectedLog.sent_at)],
                ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-gray-50 p-3">
                    <p className="text-xs font-medium text-gray-500">
                        {label}
                    </p>
                    <p className="mt-1 break-words text-sm font-semibold text-gray-800">
                        {value ?? "—"}
                    </p>
                    </div>
                ))}
                </div>

                {selectedLog.error_message && (
                <div className="rounded-xl border border-red-100 bg-red-50 p-4">
                    <p className="text-xs font-semibold text-red-700">
                    Error message
                    </p>
                    <p className="mt-2 break-words text-sm text-red-600">
                    {selectedLog.error_message}
                    </p>
                </div>
                )}

                {selectedLog.error_message && (
                  <div className="rounded-xl border border-red-100 bg-red-50 p-4">
                    <p className="text-xs font-semibold text-red-700">
                      Error message
                    </p>
                    <p className="mt-2 break-words text-sm text-red-600">
                      {selectedLog.error_message}
                    </p>
                  </div>
                )}

                {selectedLog.status === "FAILED" && (
                  <div className="flex justify-end border-t border-gray-100 pt-4">
                    <button
                      type="button"
                      disabled={processingId === selectedLog.id}
                      onClick={() => retryEmail(selectedLog)}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <FaRedo
                        className={
                          processingId === selectedLog.id ? "animate-spin" : ""
                        }
                      />
                      Retry email
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}