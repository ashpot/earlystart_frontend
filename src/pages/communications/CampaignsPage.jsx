
import React, { useCallback, useEffect, useState } from "react";
import {
  FaBullhorn,
  FaSearch,
  FaRedo,
  FaPlus,
  FaEdit,
  FaTrash,
  FaPowerOff,
  FaChevronLeft,
  FaChevronRight,
  FaEnvelope,
  FaUsers
} from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { BASE_URL } from "../../config";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";
import { useNavigate } from "react-router-dom";

const API_URL = `${BASE_URL}/api/v1/rest-auth/communications`;

const campaignTypes = [
  { value: "ONBOARDING", label: "Onboarding" },
  { value: "ENGAGEMENT", label: "Engagement" },
  { value: "EDUCATIONAL", label: "Educational" },
  { value: "PROMOTIONAL", label: "Promotional" },
];

const triggerLabels = {
  REGISTRATION: "Registration",
  MANUAL: "Manual",
};

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatLabel = (value) => {
  if (!value) return "—";

  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export default function CampaignsPage() {
  const { token } = useAuth();
  
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchInput, setSearchInput] = useState("");

  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    search: "",
    campaign_type: "",
    trigger: "",
    is_active: "",
  });

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    count: 0,
    next: null,
    previous: null,
  });

  const [processingId, setProcessingId] = useState(null);
  const [enrollmentCampaign, setEnrollmentCampaign] = useState(null);
const [parentSearch, setParentSearch] = useState("");
const [parents, setParents] = useState([]);
const [selectedParents, setSelectedParents] = useState([]);
const [parentsLoading, setParentsLoading] = useState(false);
const [enrollmentMode, setEnrollmentMode] = useState("all");
const [enrollmentLoading, setEnrollmentLoading] = useState(false);
const [parentPage, setParentPage] = useState(1);

const [parentPagination, setParentPagination] = useState({
  count: 0,
  next: null,
  previous: null,
});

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

  const loadCampaigns = useCallback(async () => {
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

      if (filters.search) params.append("search", filters.search);
      if (filters.campaign_type) {
        params.append("campaign_type", filters.campaign_type);
      }
      if (filters.trigger) params.append("trigger", filters.trigger);
      if (filters.is_active !== "") {
        params.append("is_active", filters.is_active);
      }

      const response = await fetch(
        `${API_URL}/campaigns/?${params.toString()}`,
        {
          headers: getHeaders(),
        }
      );

      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? "You do not have permission to manage campaigns."
            : `Unable to load campaigns (HTTP ${response.status}).`
        );
      }

      const result = await response.json();

      setCampaigns(result.results || result.data?.results || []);
      setPagination({
        count: result.count ?? 0,
        next: result.next ?? null,
        previous: result.previous ?? null,
      });
    } catch (err) {
      console.error("Campaign loading error:", err);
      setError(err.message || "Unable to load campaigns.");
    } finally {
      setLoading(false);
    }
  }, [token, page, filters, getHeaders]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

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

  const handleCampaignStatus = async (campaign) => {
    const action = campaign.is_active ? "deactivate" : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} "${campaign.name}"?`
    );

    if (!confirmed) return;

    setProcessingId(campaign.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/campaigns/${campaign.id}/${action}/`,
        {
          method: "POST",
          headers: getHeaders(),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || `Unable to ${action} campaign.`);
      }

      setSuccess(result.message || `Campaign ${action}d successfully.`);
      await loadCampaigns();
    } catch (err) {
      setError(err.message || "Unable to update campaign status.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (campaign) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${campaign.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setProcessingId(campaign.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/campaigns/${campaign.id}/`,
        {
          method: "DELETE",
          headers: getHeaders(),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to delete campaign.");
      }

      setSuccess(result.message || "Campaign deleted successfully.");

      if (campaigns.length === 1 && page > 1) {
        setPage((previous) => previous - 1);
      } else {
        await loadCampaigns();
      }
    } catch (err) {
      setError(err.message || "Unable to delete campaign.");
    } finally {
      setProcessingId(null);
    }
  };

 
const loadEligibleParents = async (
  campaignId,
  search = "",
  page = 1
) => {
  setParentsLoading(true);
  setError("");

  try {
    const params = new URLSearchParams({
      page: String(page),
      page_size: "20",
      search: search.trim(),
    });

    const response = await fetch(
      `${API_URL}/campaigns/${campaignId}/eligible-parents/?${params.toString()}`,
      { headers: getHeaders() }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Unable to load parents."
      );
    }

    setParents(result.results || []);

    setParentPagination({
      count: result.count || 0,
      next: result.next || null,
      previous: result.previous || null,
    });

    setParentPage(page);

  } catch (err) {
    setError(err.message);
  } finally {
    setParentsLoading(false);
  }
};


const openEnrollmentModal = (campaign) => {
  setEnrollmentCampaign(campaign);
  setEnrollmentMode("all");
  setParentSearch("");
  setParents([]);
  setSelectedParents([]);
  setParentPage(1);

  setParentPagination({
    count: 0,
    next: null,
    previous: null,
  });

  setError("");
  setSuccess("");
};

const toggleParentSelection = (parentId) => {
  setSelectedParents((previous) =>
    previous.includes(parentId)
      ? previous.filter((id) => id !== parentId)
      : [...previous, parentId]
  );
};

const handleEnrollParents = async () => {
  if (!enrollmentCampaign) return;

  if (
    enrollmentMode === "selected" &&
    selectedParents.length === 0
  ) {
    setError("Please select at least one parent.");
    return;
  }

  const confirmed = window.confirm(
    enrollmentMode === "all"
      ? `Enroll all eligible parents in "${enrollmentCampaign.name}"?`
      : `Enroll ${selectedParents.length} selected parent(s) in "${enrollmentCampaign.name}"?`
  );

  if (!confirmed) return;

  setEnrollmentLoading(true);
  setError("");
  setSuccess("");

  try {
    const payload =
      enrollmentMode === "all"
        ? { all_parents: true }
        : { parent_ids: selectedParents };

    const response = await fetch(
      `${API_URL}/campaigns/${enrollmentCampaign.id}/enroll/`,
      {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Unable to enroll parents."
      );
    }

    setSuccess(
      `Enrollment completed. ${result.enrolled} parent(s) enrolled, ` +
      `${result.already_enrolled} already enrolled, ` +
      `${result.without_email} without email. ` +
      `${result.deliveries_scheduled} email deliveries scheduled.`
    );

    setEnrollmentCampaign(null);
    setSelectedParents([]);

  } catch (err) {
    setError(err.message);
  } finally {
    setEnrollmentLoading(false);
  }
};

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.count / 20)
  );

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
                Email Campaigns
              </h1>

              <p className="mt-2 text-sm text-gray-500">
                Create, manage and monitor your automated email campaigns.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/admin/communications/campaigns/new")}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <FaPlus />
              Create Campaign
            </button>
          </div>

          {/* Messages */}
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-700"
            >
              {success}
            </div>
          )}

          {/* Campaign metrics */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Total campaigns</p>
              <h3 className="mt-2 text-3xl font-bold text-gray-900">
                {pagination.count}
              </h3>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Showing on this page</p>
              <h3 className="mt-2 text-3xl font-bold text-gray-900">
                {campaigns.length}
              </h3>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Current page</p>
              <h3 className="mt-2 text-3xl font-bold text-gray-900">
                {page} <span className="text-lg text-gray-400">/ {totalPages}</span>
              </h3>
            </div>
          </div>

          {/* Filters */}
          <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <form
              onSubmit={applyFilters}
              className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5"
            >
              <div className="xl:col-span-2">
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Search campaigns
                </label>

                <div className="relative">
                  <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search by campaign name..."
                    className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Campaign type
                </label>
                <select
                  value={filters.campaign_type}
                  onChange={(e) =>
                    updateFilter("campaign_type", e.target.value)
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">All types</option>
                  {campaignTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Trigger
                </label>
                <select
                  value={filters.trigger}
                  onChange={(e) => updateFilter("trigger", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">All triggers</option>
                  <option value="REGISTRATION">Registration</option>
                  <option value="MANUAL">Manual</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Status
                </label>
                <select
                  value={filters.is_active}
                  onChange={(e) => updateFilter("is_active", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">All statuses</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>

              <div className="flex items-end gap-2 xl:col-span-5">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <FaSearch />
                  Search
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setPage(1);
                    setFilters({
                      search: "",
                      campaign_type: "",
                      trigger: "",
                      is_active: "",
                    });
                  }}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Clear filters
                </button>

                <button
                  type="button"
                  onClick={loadCampaigns}
                  disabled={loading}
                  className="ml-auto inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  <FaRedo className={loading ? "animate-spin" : ""} />
                  Refresh
                </button>
              </div>
            </form>
          </section>

          {/* Campaign table */}
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
              <div>
                <h2 className="font-bold text-gray-900">
                  All Campaigns
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {pagination.count} campaign(s) found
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
            ) : campaigns.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-6 py-4">Campaign</th>
                      <th className="px-6 py-4">Type</th>
                      <th className="px-6 py-4">Trigger</th>
                      <th className="px-6 py-4">Audience</th>
                      <th className="px-6 py-4">Emails</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Created</th>
                      <th className="px-6 py-4">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {campaigns.map((campaign) => (
                      <tr
                        key={campaign.id}
                        className="transition hover:bg-gray-50"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                              <FaBullhorn />
                            </div>

                            <div>
                              <p className="font-semibold text-gray-900">
                                {campaign.name}
                              </p>
                              <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                                {campaign.description || "No description"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-gray-600">
                          {formatLabel(campaign.campaign_type)}
                        </td>

                        <td className="px-6 py-4 text-gray-600">
                          {triggerLabels[campaign.trigger] || formatLabel(campaign.trigger)}
                        </td>

                        <td className="px-6 py-4 text-gray-600">
                          {formatLabel(campaign.audience)}
                        </td>

                        <td className="px-6 py-4 font-semibold text-gray-700">
                          {campaign.total_emails ?? 0}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              campaign.is_active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {campaign.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-gray-500">
                          {formatDate(campaign.created_at)}
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              title="Edit campaign"
                              onClick={() =>
  navigate(`/admin/communications/campaigns/${campaign.id}`)
}
                              className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                            >
                              <FaEdit />
                            </button>
                            {campaign.trigger === "MANUAL" && (
                                <button
                                    type="button"
                                    title="Enroll parents"
                                    onClick={() => openEnrollmentModal(campaign)}
                                    disabled={!campaign.is_active}
                                    className="rounded-lg p-2 text-blue-600 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    <FaUsers />
                                </button>
                                )}

                            <button
                              type="button"
                              title={campaign.is_active ? "Deactivate" : "Activate"}
                              disabled={processingId === campaign.id}
                              onClick={() => handleCampaignStatus(campaign)}
                              className="rounded-lg p-2 text-amber-600 hover:bg-amber-50 disabled:opacity-40"
                            >
                              <FaPowerOff />
                            </button>
                            <button
                                type="button"
                                title="Manage email sequence"
                                onClick={() =>
                                    navigate(`/admin/communications/campaigns/${campaign.id}/emails`)
                                }
                                className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                                >
                                <FaEnvelope />
                                </button>

                            <button
                              type="button"
                              title="Delete campaign"
                              disabled={processingId === campaign.id}
                              onClick={() => handleDelete(campaign)}
                              className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-40"
                            >
                              <FaTrash />
                            </button>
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
                  <FaBullhorn />
                </div>
                <h3 className="font-semibold text-gray-900">
                  No campaigns found
                </h3>
                <p className="mt-2 max-w-sm text-sm text-gray-500">
                  There are no campaigns matching your search or filters.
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
          
          {enrollmentCampaign && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
    <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-xl">

      <div className="flex items-center justify-between border-b border-gray-100 p-5">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Enroll Parents
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {enrollmentCampaign.name}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEnrollmentCampaign(null)}
          className="rounded-lg px-3 py-2 text-gray-500 hover:bg-gray-100"
        >
          ✕
        </button>
      </div>

      <div className="space-y-5 p-5">

        <div>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Who should be enrolled?
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            <button
              type="button"
              onClick={() => setEnrollmentMode("all")}
              className={`rounded-xl border p-4 text-left ${
                enrollmentMode === "all"
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-gray-200 hover:bg-gray-50"
              }`}
            >
              <FaUsers className="mb-2 text-xl text-indigo-600" />
              <p className="font-semibold text-gray-900">
                All Parents
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Enroll every eligible parent with an email address.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setEnrollmentMode("selected")}
              className={`rounded-xl border p-4 text-left ${
                enrollmentMode === "selected"
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-gray-200 hover:bg-gray-50"
              }`}
            >
              <FaSearch className="mb-2 text-xl text-indigo-600" />
              <p className="font-semibold text-gray-900">
                Select Parents
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Search and select specific parents.
              </p>
            </button>

          </div>
        </div>

        {enrollmentMode === "selected" && (
          <>
            <div>
              <input
                type="text"
                value={parentSearch}
                onChange={(e) => setParentSearch(e.target.value)}
                onKeyDown={(e) => {
                if (e.key === "Enter") {
                    setParentPage(1);
                    loadEligibleParents(
                    enrollmentCampaign.id,
                    parentSearch,
                    1
                    );
                }
                }}
                placeholder="Search by parent name or email..."
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
              />

              <button
                type="button"
                onClick={() => {
                    setParentPage(1);
                    loadEligibleParents(
                        enrollmentCampaign.id,
                        parentSearch,
                        1
                    );
                    }}
                className="mt-2 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Search Parents
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-xl border border-gray-200">

              {parentsLoading ? (
                <p className="p-5 text-center text-sm text-gray-500">
                  Loading parents...
                </p>
              ) : parents.length ? (
                parents.map((parent) => (
                  <label
                    key={parent.id}
                    className="flex cursor-pointer items-center gap-3 border-b border-gray-100 p-4 last:border-0 hover:bg-gray-50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedParents.includes(parent.id)}
                      onChange={() =>
                        toggleParentSelection(parent.id)
                      }
                      className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                    />

                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        {parent.first_name} {parent.last_name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {parent.email}
                      </p>
                    </div>
                  </label>
                ))
              ) : (
                <p className="p-5 text-center text-sm text-gray-500">
                  No eligible parents found.
                </p>
              )}

            </div>

            <div className="flex items-center justify-between gap-3">
  <p className="text-xs text-gray-500">
    {parentPagination.count} eligible parents
  </p>

  <div className="flex items-center gap-2">
    <button
      type="button"
      disabled={!parentPagination.previous || parentsLoading}
      onClick={() =>
        loadEligibleParents(
          enrollmentCampaign.id,
          parentSearch,
          parentPage - 1
        )
      }
      className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
    >
      Previous
    </button>

    <span className="text-sm font-medium text-gray-600">
      {parentPage} / {Math.max(
        1,
        Math.ceil(parentPagination.count / 20)
      )}
    </span>

    <button
      type="button"
      disabled={!parentPagination.next || parentsLoading}
      onClick={() =>
        loadEligibleParents(
          enrollmentCampaign.id,
          parentSearch,
          parentPage + 1
        )
      }
      className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
    >
      Next
    </button>
  </div>
</div>

            <p className="text-sm font-medium text-indigo-700">
              {selectedParents.length} parent(s) selected
            </p>
          </>
        )}

        {enrollmentMode === "all" && (
          <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-800">
            All eligible parent accounts with email addresses will be
            enrolled. Parents already enrolled in this campaign will
            be skipped.
          </p>
        )}

      </div>

      <div className="flex justify-end gap-3 border-t border-gray-100 p-5">

        <button
          type="button"
          onClick={() => setEnrollmentCampaign(null)}
          disabled={enrollmentLoading}
          className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleEnrollParents}
          disabled={
            enrollmentLoading ||
            (enrollmentMode === "selected" &&
              selectedParents.length === 0)
          }
          className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enrollmentLoading ? "Enrolling..." : "Confirm Enrollment"}
        </button>

      </div>

    </div>
  </div>
)}
          <footer className="mt-8 pb-4 text-center text-xs text-gray-400">
            Earlystart Communications
          </footer>
        </main>
      </div>
    </div>
  );
}
