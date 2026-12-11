
import React, { useCallback, useEffect, useState } from "react";
import {
  FaUsers,
  FaSearch,
  FaRedo,
  FaChevronLeft,
  FaChevronRight,
  FaEye,
  FaTimes,
  FaPause,
  FaPlay,
  FaBan,
  FaBell,
} from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { BASE_URL } from "../../config";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";

const API_URL = `${BASE_URL}/api/v1/rest-auth/communications`;

const PAGE_SIZE = 20;

const formatDate = (date) => {
  if (!date) return "—";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleString("en-NG", {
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

const enrollmentStyles = {
  ACTIVE: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  PAUSED: "bg-amber-50 text-amber-700",
  CANCELLED: "bg-red-50 text-red-700",
};

const deliveryStyles = {
  SENT: "bg-emerald-50 text-emerald-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  PENDING: "bg-amber-50 text-amber-700",
  SCHEDULED: "bg-amber-50 text-amber-700",
  PROCESSING: "bg-blue-50 text-blue-700",
  FAILED: "bg-red-50 text-red-700",
  SKIPPED: "bg-gray-100 text-gray-600",
};

export default function DeviceCampaignEnrollmentsPage() {
  const { token } = useAuth();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [enrollments, setEnrollments] = useState([]);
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

  const [selectedEnrollment, setSelectedEnrollment] = useState(null);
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
      console.error("Device campaign loading error:", err);
    }
  }, [token, getHeaders]);

  const loadEnrollments = useCallback(async () => {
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
        `${API_URL}/notification-enrollments/?${params.toString()}`,
        { headers: getHeaders() }
      );

      const result = await parseResponse(response);
      const list = getList(result);

      setEnrollments(list);
      setPagination({
        count: result.count ?? result.data?.count ?? list.length,
        next: result.next ?? result.data?.next ?? null,
        previous: result.previous ?? result.data?.previous ?? null,
      });
    } catch (err) {
      console.error("Device enrollment loading error:", err);
      setError(err.message || "Unable to load device campaign enrollments.");
    } finally {
      setLoading(false);
    }
  }, [token, page, filters, getHeaders]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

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

  const openDetails = async (enrollment) => {
    setSelectedEnrollment(null);
    setDetailLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/notification-enrollments/${enrollment.id}/`,
        { headers: getHeaders() }
      );

      const result = await parseResponse(response);
      setSelectedEnrollment(result.data ?? result);
    } catch (err) {
      setError(err.message || "Unable to load enrollment details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const manageEnrollment = async (enrollment, action) => {
    const actionLabels = {
      pause: "pause",
      resume: "resume",
      cancel: "cancel",
    };

    const userName =
      enrollment.user_name ||
      enrollment.parent_name ||
      enrollment.student_name ||
      enrollment.user_email ||
      "this user";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabels[action]} the campaign enrollment for ${userName}?`
    );

    if (!confirmed) return;

    setProcessingId(enrollment.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/notification-enrollments/${enrollment.id}/${action}/`,
        {
          method: "POST",
          headers: getHeaders(),
        }
      );

      const result = await parseResponse(response);

      setSuccess(
        result.message || `Enrollment ${action} successful.`
      );

      await loadEnrollments();

      if (selectedEnrollment) {
        const selectedId =
          selectedEnrollment.enrollment?.id ?? selectedEnrollment.id;

        if (selectedId === enrollment.id) {
          await openDetails(enrollment);
        }
      }
    } catch (err) {
      setError(err.message || `Unable to ${action} enrollment.`);
    } finally {
      setProcessingId(null);
    }
  };

  const enrollmentFromDetail =
    selectedEnrollment?.enrollment ?? selectedEnrollment;

  const notificationLogs =
    selectedEnrollment?.notification_logs ??
    selectedEnrollment?.delivery_logs ??
    selectedEnrollment?.logs ??
    [];

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.count / PAGE_SIZE)
  );

  const statusCounts = enrollments.reduce((counts, enrollment) => {
    const status = enrollment.status || "UNKNOWN";
    counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, {});

  const getUserName = (enrollment) =>
    enrollment.user_name ||
    enrollment.parent_name ||
    enrollment.student_name ||
    enrollment.recipient_name ||
    enrollment.user?.full_name ||
    enrollment.user?.username ||
    "—";

  const getUserEmail = (enrollment) =>
    enrollment.user_email ||
    enrollment.parent_email ||
    enrollment.student_email ||
    enrollment.recipient_email ||
    enrollment.user?.email ||
    "—";

  const getCampaignName = (enrollment) =>
    enrollment.campaign_name ||
    enrollment.campaign?.name ||
    "—";

  const getDeviceLabel = (enrollment) =>
    enrollment.device_name ||
    enrollment.device_type ||
    enrollment.platform ||
    "—";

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
                Device Campaign Enrollments
              </h1>
              <p className="mt-2 text-sm text-gray-500">
                Monitor users enrolled in automated device notification campaigns.
              </p>
            </div>

            <button
              type="button"
              onClick={loadEnrollments}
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
          <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Total enrollments", value: pagination.count },
              { label: "Active on this page", value: statusCounts.ACTIVE || 0 },
              { label: "Completed on this page", value: statusCounts.COMPLETED || 0 },
              { label: "Paused on this page", value: statusCounts.PAUSED || 0 },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <p className="text-xs text-gray-500">{item.label}</p>
                <h3 className="mt-2 text-2xl font-bold text-gray-900">
                  {item.value}
                </h3>
              </div>
            ))}
          </div>

          {/* Filters */}
          <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <form
              onSubmit={applyFilters}
              className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
            >
              <div className="xl:col-span-2">
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Search users
                </label>
                <div className="relative">
                  <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Search name or email..."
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
                  Enrollment status
                </label>
                <select
                  value={filters.status}
                  onChange={(event) =>
                    updateFilter("status", event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PAUSED">Paused</option>
                  <option value="CANCELLED">Cancelled</option>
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

          {/* Enrollment table */}
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-5">
              <h2 className="font-bold text-gray-900">All Enrollments</h2>
              <p className="mt-1 text-xs text-gray-500">
                {pagination.count} enrollment(s) found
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
            ) : enrollments.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1100px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-6 py-4">User</th>
                      <th className="px-6 py-4">Campaign</th>
                      <th className="px-6 py-4">Device</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Enrolled at</th>
                      <th className="px-6 py-4">Completed at</th>
                      <th className="px-6 py-4">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {enrollments.map((enrollment) => (
                      <tr
                        key={enrollment.id}
                        className="transition hover:bg-gray-50"
                      >
                        <td className="px-6 py-4">
                          <p className="font-semibold text-gray-900">
                            {getUserName(enrollment)}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {getUserEmail(enrollment)}
                          </p>
                        </td>

                        <td className="px-6 py-4 font-medium text-gray-700">
                          {getCampaignName(enrollment)}
                        </td>

                        <td className="px-6 py-4 text-gray-500">
                          {getDeviceLabel(enrollment)}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              enrollmentStyles[enrollment.status] ||
                              "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {formatLabel(enrollment.status)}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-gray-500">
                          {formatDate(enrollment.enrolled_at)}
                        </td>

                        <td className="px-6 py-4 text-gray-500">
                          {formatDate(enrollment.completed_at)}
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              title="View enrollment"
                              onClick={() => openDetails(enrollment)}
                              className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                            >
                              <FaEye />
                            </button>

                            {enrollment.status === "ACTIVE" && (
                              <button
                                type="button"
                                title="Pause enrollment"
                                disabled={processingId === enrollment.id}
                                onClick={() =>
                                  manageEnrollment(enrollment, "pause")
                                }
                                className="rounded-lg p-2 text-amber-600 hover:bg-amber-50 disabled:opacity-40"
                              >
                                <FaPause />
                              </button>
                            )}

                            {enrollment.status === "PAUSED" && (
                              <button
                                type="button"
                                title="Resume enrollment"
                                disabled={processingId === enrollment.id}
                                onClick={() =>
                                  manageEnrollment(enrollment, "resume")
                                }
                                className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50 disabled:opacity-40"
                              >
                                <FaPlay />
                              </button>
                            )}

                            {["ACTIVE", "PAUSED"].includes(enrollment.status) && (
                              <button
                                type="button"
                                title="Cancel enrollment"
                                disabled={processingId === enrollment.id}
                                onClick={() =>
                                  manageEnrollment(enrollment, "cancel")
                                }
                                className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-40"
                              >
                                <FaBan />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-2xl text-indigo-500">
                  <FaUsers />
                </div>
                <h3 className="font-semibold text-gray-900">
                  No enrollments found
                </h3>
                <p className="mt-2 max-w-sm text-sm text-gray-500">
                  There are no device campaign enrollments matching your filters.
                </p>
              </div>
            )}

            {/* Pagination */}
            {!loading && pagination.count > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-4">
                <p className="text-xs text-gray-500">
                  Showing {Math.min((page - 1) * PAGE_SIZE + 1, pagination.count)}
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

      {/* Enrollment details modal */}
      {(selectedEnrollment || detailLoading) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (!detailLoading) setSelectedEnrollment(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="device-enrollment-details-title"
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2
                  id="device-enrollment-details-title"
                  className="font-bold text-gray-900"
                >
                  Enrollment details
                </h2>
                {enrollmentFromDetail && (
                  <p className="mt-1 text-xs text-gray-500">
                    Enrollment #{enrollmentFromDetail.id}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={detailLoading}
                onClick={() => setSelectedEnrollment(null)}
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
            ) : enrollmentFromDetail && (
              <div className="space-y-6 p-5">
                <section>
                  <h3 className="mb-3 text-sm font-bold text-gray-900">
                    User and campaign information
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {[
                      ["User", getUserName(enrollmentFromDetail)],
                      ["Email", getUserEmail(enrollmentFromDetail)],
                      ["Campaign", getCampaignName(enrollmentFromDetail)],
                      ["Status", formatLabel(enrollmentFromDetail.status)],
                      ["Device", getDeviceLabel(enrollmentFromDetail)],
                      ["Enrolled at", formatDate(enrollmentFromDetail.enrolled_at)],
                      ["Completed at", formatDate(enrollmentFromDetail.completed_at)],
                      ["Next notification", formatDate(enrollmentFromDetail.next_scheduled_at)],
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

                {/* Notification delivery records */}
                <section>
                  <div className="mb-3">
                    <h3 className="text-sm font-bold text-gray-900">
                      Notification delivery history
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      {notificationLogs.length} delivery record(s)
                    </p>
                  </div>

                  {notificationLogs.length ? (
                    <div className="space-y-3">
                      {notificationLogs.map((log, index) => (
                        <div
                          key={log.id ?? index}
                          className="rounded-xl border border-gray-100 p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                <FaBell />
                              </div>

                              <div>
                                <p className="font-semibold text-gray-900">
                                  {log.notification_name ||
                                    log.title ||
                                    log.campaign_notification?.name ||
                                    `Notification ${index + 1}`}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                  {log.body || log.message || "No message preview available."}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                deliveryStyles[log.status] ||
                                "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {formatLabel(log.status)}
                            </span>
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {[
                              ["Scheduled", formatDate(log.scheduled_at)],
                              ["Sent", formatDate(log.sent_at)],
                              ["Delivered", formatDate(log.delivered_at)],
                              ["Attempts", log.attempt_count ?? log.attempts],
                            ].map(([label, value]) => (
                              <div key={label}>
                                <p className="text-xs text-gray-400">{label}</p>
                                <p className="mt-1 break-words text-xs font-semibold text-gray-700">
                                  {value ?? "—"}
                                </p>
                              </div>
                            ))}
                          </div>

                          {(log.error_message || log.failure_reason) && (
                            <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-600">
                              {log.error_message || log.failure_reason}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-500">
                      No notification delivery records are available for this enrollment.
                    </div>
                  )}
                </section>

                {/* Enrollment actions */}
                {["ACTIVE", "PAUSED"].includes(enrollmentFromDetail.status) && (
                  <section className="flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4">
                    {enrollmentFromDetail.status === "ACTIVE" ? (
                      <button
                        type="button"
                        disabled={processingId === enrollmentFromDetail.id}
                        onClick={() =>
                          manageEnrollment(enrollmentFromDetail, "pause")
                        }
                        className="inline-flex items-center gap-2 rounded-xl border border-amber-200 px-4 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                      >
                        <FaPause />
                        Pause enrollment
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={processingId === enrollmentFromDetail.id}
                        onClick={() =>
                          manageEnrollment(enrollmentFromDetail, "resume")
                        }
                        className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                      >
                        <FaPlay />
                        Resume enrollment
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={processingId === enrollmentFromDetail.id}
                      onClick={() =>
                        manageEnrollment(enrollmentFromDetail, "cancel")
                      }
                      className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <FaBan />
                      Cancel enrollment
                    </button>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
