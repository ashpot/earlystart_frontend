
import React, { useCallback, useEffect, useState } from "react";
import {
  FaBell,
  FaSearch,
  FaRedo,
  FaChevronLeft,
  FaChevronRight,
  FaEye,
  FaTimes,
  FaCheckCircle,
  FaClock,
  FaExclamationCircle,
  FaSpinner,
} from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { BASE_URL } from "../../config";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";

const API_URL = `${BASE_URL}/api/v1/rest-auth/communications`;
const PAGE_SIZE = 20;

const statusStyles = {
  SENT: "bg-blue-50 text-blue-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  PENDING: "bg-amber-50 text-amber-700",
  SCHEDULED: "bg-amber-50 text-amber-700",
  PROCESSING: "bg-indigo-50 text-indigo-700",
  FAILED: "bg-red-50 text-red-700",
  SKIPPED: "bg-gray-100 text-gray-600",
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatLabel = (value) => {
  if (!value) return "—";

  return String(value)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const getList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.results)) return result.results;
  if (Array.isArray(result?.data?.results)) return result.data.results;
  if (Array.isArray(result?.data)) return result.data;
  return [];
};

const getRecipientName = (log) =>
  log.user_name ||
  log.recipient_name ||
  log.parent_name ||
  log.student_name ||
  log.user?.full_name ||
  log.user?.username ||
  "—";

const getRecipientEmail = (log) =>
  log.user_email ||
  log.recipient_email ||
  log.parent_email ||
  log.student_email ||
  log.user?.email ||
  "—";

const getNotificationTitle = (log) =>
  log.notification_title ||
  log.title ||
  log.notification_name ||
  log.campaign_notification?.title ||
  log.notification?.title ||
  "Untitled notification";

const getCampaignName = (log) =>
  log.campaign_name ||
  log.campaign?.name ||
  log.enrollment?.campaign_name ||
  "—";

const getMessage = (log) =>
  log.body ||
  log.message ||
  log.notification_body ||
  log.notification?.body ||
  "—";

export default function DeviceNotificationLogsPage() {
  const { token } = useAuth();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [logs, setLogs] = useState([]);
  const [campaigns, setCampaigns] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    campaign_id: "",
    status: "",
  });

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    count: 0,
    next: null,
    previous: null,
  });

  const [selectedLog, setSelectedLog] = useState(null);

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

  const parseResponse = async (response) => {
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.detail ||
          result.message ||
          result.error ||
          `Request failed (HTTP ${response.status}).`
      );
    }

    return result;
  };

  const loadCampaigns = useCallback(async () => {
    if (!token) return;

    try {
      const response = await fetch(
        `${API_URL}/device-campaigns/?page_size=100`,
        { headers: getHeaders() }
      );

      const result = await parseResponse(response);
      setCampaigns(getList(result));
    } catch (err) {
      console.error("Campaign filter loading error:", err);
    }
  }, [token, getHeaders]);

  const loadLogs = useCallback(async () => {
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
        page_size: String(PAGE_SIZE),
      });

      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });

      const response = await fetch(
        `${API_URL}/notification-logs/?${params.toString()}`,
        { headers: getHeaders() }
      );

      const result = await parseResponse(response);
      const list = getList(result);

      setLogs(list);
      setPagination({
        count: result.count ?? result.data?.count ?? list.length,
        next: result.next ?? result.data?.next ?? null,
        previous: result.previous ?? result.data?.previous ?? null,
      });
    } catch (err) {
      console.error("Notification logs loading error:", err);
      setError(err.message || "Unable to load notification delivery logs.");
    } finally {
      setLoading(false);
    }
  }, [token, page, filters, getHeaders]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const applyFilters = (event) => {
    event.preventDefault();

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
      campaign_id: "",
      status: "",
    });
  };

  const openLogDetails = async (log) => {
    setSelectedLog({ ...log, _loading: true });
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/notification-logs/${log.id}/`,
        { headers: getHeaders() }
      );

      const result = await parseResponse(response);
      setSelectedLog(result.data ?? result);
    } catch (err) {
      // Keep the list record visible if a separate detail endpoint is unavailable.
      setSelectedLog(log);
      setError(err.message || "Unable to load delivery details.");
    }
  };

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.count / PAGE_SIZE)
  );

  const counts = logs.reduce(
    (summary, log) => {
      const status = String(log.status || "").toUpperCase();

      if (status === "SENT" || status === "DELIVERED") {
        summary.success += 1;
      } else if (status === "FAILED") {
        summary.failed += 1;
      } else if (
        status === "PENDING" ||
        status === "SCHEDULED" ||
        status === "PROCESSING"
      ) {
        summary.pending += 1;
      }

      return summary;
    },
    { success: 0, failed: 0, pending: 0 }
  );

  const selectedLogStatus = String(selectedLog?.status || "").toUpperCase();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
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

      {/* Main content */}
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
                Device Notification Logs
              </h1>
              <p className="mt-2 text-sm text-gray-500">
                Monitor notification delivery activity across all campaigns.
              </p>
            </div>

            <button
              type="button"
              onClick={loadLogs}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              <FaRedo className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {/* Messages */}
          {error && (
            <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
              <span>{error}</span>
              <button type="button" onClick={() => setError("")}>
                <FaTimes />
              </button>
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-700">
              <span>{success}</span>
              <button type="button" onClick={() => setSuccess("")}>
                <FaTimes />
              </button>
            </div>
          )}

          {/* Summary cards */}
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: "Total records",
                value: pagination.count,
                icon: FaBell,
                color: "text-indigo-600 bg-indigo-50",
              },
              {
                label: "Successful on this page",
                value: counts.success,
                icon: FaCheckCircle,
                color: "text-emerald-600 bg-emerald-50",
              },
              {
                label: "Pending on this page",
                value: counts.pending,
                icon: FaClock,
                color: "text-amber-600 bg-amber-50",
              },
              {
                label: "Failed on this page",
                value: counts.failed,
                icon: FaExclamationCircle,
                color: "text-red-600 bg-red-50",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-gray-500">{item.label}</p>
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.color}`}
                    >
                      <Icon />
                    </span>
                  </div>
                  <h3 className="mt-3 text-2xl font-bold text-gray-900">
                    {item.value}
                  </h3>
                </div>
              );
            })}
          </div>

          <p className="mb-4 text-xs text-gray-400">
            Status summary reflects the records on the current page. Total records reflects the API's filtered count.
          </p>

          {/* Filters */}
          <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <form
              onSubmit={applyFilters}
              className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
            >
              <div className="xl:col-span-2">
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Search delivery records
                </label>
                <div className="relative">
                  <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Search recipient, title, or message..."
                    className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Campaign
                </label>
                <select
                  value={filters.campaign_id}
                  onChange={(event) =>
                    updateFilter("campaign_id", event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">All campaigns</option>
                  {campaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Delivery status
                </label>
                <select
                  value={filters.status}
                  onChange={(event) =>
                    updateFilter("status", event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">All statuses</option>
                  <option value="SENT">Sent</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="PENDING">Pending</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="FAILED">Failed</option>
                  <option value="SKIPPED">Skipped</option>
                </select>
              </div>

              <div className="flex items-end gap-2 md:col-span-2 xl:col-span-4">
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

          {/* Logs table */}
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-5">
              <h2 className="font-bold text-gray-900">
                Notification Delivery Records
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                {pagination.count} record(s) found
              </p>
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
                <table className="w-full min-w-[1100px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-6 py-4">Notification</th>
                      <th className="px-6 py-4">Recipient</th>
                      <th className="px-6 py-4">Campaign</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Scheduled</th>
                      <th className="px-6 py-4">Sent / Delivered</th>
                      <th className="px-6 py-4">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {logs.map((log) => (
                      <tr
                        key={log.id}
                        className="transition hover:bg-gray-50"
                      >
                        <td className="max-w-xs px-6 py-4">
                          <p className="truncate font-semibold text-gray-900">
                            {getNotificationTitle(log)}
                          </p>
                          <p className="mt-1 truncate text-xs text-gray-500">
                            {getMessage(log)}
                          </p>
                        </td>

                        <td className="px-6 py-4">
                          <p className="font-medium text-gray-800">
                            {getRecipientName(log)}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {getRecipientEmail(log)}
                          </p>
                        </td>

                        <td className="px-6 py-4 text-gray-600">
                          {getCampaignName(log)}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              statusStyles[String(log.status || "").toUpperCase()] ||
                              "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {formatLabel(log.status)}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-gray-500">
                          {formatDate(log.scheduled_at)}
                        </td>

                        <td className="px-6 py-4 text-gray-500">
                          {formatDate(log.delivered_at || log.sent_at)}
                        </td>

                        <td className="px-6 py-4">
                          <button
                            type="button"
                            title="View delivery details"
                            onClick={() => openLogDetails(log)}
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
                  <FaBell />
                </div>
                <h3 className="font-semibold text-gray-900">
                  No delivery records found
                </h3>
                <p className="mt-2 max-w-sm text-sm text-gray-500">
                  No notification delivery records match your filters.
                </p>
              </div>
            )}

            {/* Pagination */}
            {!loading && pagination.count > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-4">
                <p className="text-xs text-gray-500">
                  Showing{" "}
                  {Math.min((page - 1) * PAGE_SIZE + 1, pagination.count)}
                  {" – "}
                  {Math.min(page * PAGE_SIZE, pagination.count)}
                  {" of "}
                  {pagination.count}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!pagination.previous}
                    onClick={() => setPage((previous) => previous - 1)}
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40"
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
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40"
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
            aria-labelledby="notification-log-details-title"
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2
                  id="notification-log-details-title"
                  className="font-bold text-gray-900"
                >
                  Delivery details
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Delivery record #{selectedLog.id}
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

            {selectedLog._loading ? (
              <div className="flex items-center justify-center gap-3 p-10 text-sm text-gray-500">
                <FaSpinner className="animate-spin" />
                Loading delivery details...
              </div>
            ) : (
              <div className="space-y-6 p-5">
                <section>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-gray-900">
                        {getNotificationTitle(selectedLog)}
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {getCampaignName(selectedLog)}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        statusStyles[selectedLogStatus] ||
                        "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {formatLabel(selectedLog.status)}
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl bg-gray-50 p-4">
                    <p className="whitespace-pre-wrap text-sm leading-6 text-gray-700">
                      {getMessage(selectedLog)}
                    </p>
                  </div>
                </section>

                <section>
                  <h3 className="mb-3 text-sm font-bold text-gray-900">
                    Recipient information
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      ["Recipient", getRecipientName(selectedLog)],
                      ["Email", getRecipientEmail(selectedLog)],
                      [
                        "Device",
                        selectedLog.device_name ||
                          selectedLog.device_type ||
                          selectedLog.platform,
                      ],
                      [
                        "Platform",
                        selectedLog.platform ||
                          selectedLog.device_platform,
                      ],
                      ["Campaign", getCampaignName(selectedLog)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-gray-50 p-3">
                        <p className="text-xs font-medium text-gray-500">
                          {label}
                        </p>
                        <p className="mt-1 break-words text-sm font-semibold text-gray-800">
                          {value || "—"}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className="mb-3 text-sm font-bold text-gray-900">
                    Delivery timeline
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      ["Created", formatDate(selectedLog.created_at)],
                      ["Scheduled", formatDate(selectedLog.scheduled_at)],
                      ["Processing", formatDate(selectedLog.processing_at)],
                      ["Sent", formatDate(selectedLog.sent_at)],
                      ["Delivered", formatDate(selectedLog.delivered_at)],
                      ["Last attempt", formatDate(selectedLog.last_attempt_at)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-gray-50 p-3">
                        <p className="text-xs font-medium text-gray-500">
                          {label}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-gray-800">
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    ["Attempts", selectedLog.attempt_count ?? selectedLog.attempts ?? 0],
                    ["Provider", selectedLog.provider || selectedLog.gateway],
                    ["Provider reference", selectedLog.provider_message_id || selectedLog.message_id],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-gray-100 p-3">
                      <p className="text-xs font-medium text-gray-500">
                        {label}
                      </p>
                      <p className="mt-1 break-words text-sm font-semibold text-gray-800">
                        {value ?? "—"}
                      </p>
                    </div>
                  ))}
                </section>

                {(selectedLog.error_message ||
                  selectedLog.failure_reason ||
                  selectedLog.response_message) && (
                  <section className="rounded-xl border border-red-100 bg-red-50 p-4">
                    <h3 className="text-sm font-bold text-red-700">
                      Delivery error
                    </h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-red-600">
                      {selectedLog.error_message ||
                        selectedLog.failure_reason ||
                        selectedLog.response_message}
                    </p>
                  </section>
                )}

                {selectedLogStatus === "FAILED" && (
                  <p className="text-xs text-gray-500">
                    This record is marked as failed. Retry functionality is not included on this screen.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
