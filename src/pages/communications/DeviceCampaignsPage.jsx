
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaBell,
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaPowerOff,
  FaUsers,
  FaChartBar,
  FaList,
  FaSpinner,
  FaTimes,
  FaRedo,
} from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { deviceCampaignService } from "../../services/deviceCampaignService";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";

const initialForm = {
  name: "",
  description: "",
  campaign_type: "ONBOARDING",
  trigger: "REGISTRATION",
  audience: "ALL_PARENTS",
  is_active: false,
};

const unwrapList = (result) =>
  result.results ||
  result.data?.results ||
  result.data ||
  result ||
  [];

const formatLabel = (value) =>
  (value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

export default function DeviceCampaignsPage() {
  const navigate = useNavigate();
  const { token } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [campaigns, setCampaigns] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  const toggleSidebar = useCallback(() => {
    setCollapsed((previous) => !previous);
  }, []);

  const loadCampaigns = useCallback(async () => {
    if (!token) {
      setError("Your session could not be found. Please sign in again.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await deviceCampaignService.getCampaigns(token, {
        page_size: 100,
      });

      const list = unwrapList(result);
      setCampaigns(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Unable to load campaigns.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (campaign) => {
    setEditingId(campaign.id);

    setForm({
      name: campaign.name || "",
      description: campaign.description || "",
      campaign_type: campaign.campaign_type || "ONBOARDING",
      trigger: campaign.trigger || "REGISTRATION",
      audience: campaign.audience || "ALL_PARENTS",
      is_active: Boolean(campaign.is_active),
    });

    setShowForm(true);
    setError("");
    setSuccess("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (editingId) {
        await deviceCampaignService.updateCampaign(
          token,
          editingId,
          form
        );
      } else {
        await deviceCampaignService.createCampaign(token, form);
      }

      setSuccess(
        editingId
          ? "Campaign updated successfully."
          : "Campaign created successfully."
      );

      resetForm();
      await loadCampaigns();
    } catch (err) {
      setError(err.message || "Unable to save campaign.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (campaign) => {
    const action = campaign.is_active ? "deactivate" : "activate";

    if (!window.confirm(
      `Are you sure you want to ${action} "${campaign.name}"?`
    )) return;

    setProcessingId(campaign.id);
    setError("");
    setSuccess("");

    try {
      if (campaign.is_active) {
        await deviceCampaignService.deactivateCampaign(token, campaign.id);
      } else {
        await deviceCampaignService.activateCampaign(token, campaign.id);
      }

      setSuccess(`Campaign ${action}d successfully.`);
      await loadCampaigns();
    } catch (err) {
      setError(err.message || `Unable to ${action} campaign.`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleEnroll = async (campaign) => {
    if (!window.confirm(
      `Enroll all eligible users in "${campaign.name}"?`
    )) return;

    setProcessingId(campaign.id);
    setError("");
    setSuccess("");

    try {
      const result = await deviceCampaignService.enrollCampaign(
        token,
        campaign.id
      );

      setSuccess(
        result.message ||
        `${result.new_enrollments || 0} new users enrolled successfully.`
      );

      await loadCampaigns();
    } catch (err) {
      setError(err.message || "Unable to enroll users.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (campaign) => {
    if (!window.confirm(
      `Delete "${campaign.name}"? Campaigns with enrollments cannot be deleted.`
    )) return;

    setProcessingId(campaign.id);
    setError("");
    setSuccess("");

    try {
      await deviceCampaignService.deleteCampaign(token, campaign.id);

      setSuccess("Campaign deleted successfully.");
      await loadCampaigns();
    } catch (err) {
      setError(err.message || "Unable to delete campaign.");
    } finally {
      setProcessingId(null);
    }
  };

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((campaign) => {
      const matchesSearch =
        campaign.name.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && campaign.is_active) ||
        (statusFilter === "INACTIVE" && !campaign.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [campaigns, search, statusFilter]);

  const stats = useMemo(() => ({
    total: campaigns.length,
    active: campaigns.filter((c) => c.is_active).length,
    inactive: campaigns.filter((c) => !c.is_active).length,
    messages: campaigns.reduce(
      (total, campaign) =>
        total + Number(campaign.total_notifications || 0),
      0
    ),
  }), [campaigns]);

  const inputClass =
    "mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  const labelClass = "text-sm font-semibold text-gray-700";

  return (
    <div className="min-h-screen bg-gray-50">
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden overflow-y-auto border-r border-gray-100 bg-white md:block ${
          collapsed ? "w-20" : "w-60"
        }`}
      >
        {collapsed ? (
          <CollapsedSidebar
            toggleSidebar={toggleSidebar}
            isSidebarCollapsed={collapsed}
          />
        ) : (
          <Sidebar
            toggleSidebar={toggleSidebar}
            isSidebarCollapsed={collapsed}
          />
        )}
      </aside>

      <div className={`min-h-screen min-w-0 transition-[margin] ${
        collapsed ? "md:ml-20" : "md:ml-60"
      }`}>
        <DashboardNavbar
          toggleSidebar={toggleSidebar}
          isSidebarCollapsed={collapsed}
        />

        <main className="px-4 py-6 sm:px-6 lg:px-8">

          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-indigo-600">
                Communications / Device Notifications
              </p>
              <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
                Notification Campaigns
              </h1>
              <p className="mt-2 text-sm text-gray-500">
                Create, automate and monitor push notification campaigns.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={loadCampaigns}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                <FaRedo className={loading ? "animate-spin" : ""} />
                Refresh
              </button>

              <button
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                  setError("");
                  setSuccess("");
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <FaPlus />
                Create Campaign
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-5 flex items-center justify-between rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
              {error}
              <button onClick={() => setError("")}><FaTimes /></button>
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-center justify-between rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-700">
              {success}
              <button onClick={() => setSuccess("")}><FaTimes /></button>
            </div>
          )}

          {/* Statistics */}
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Total campaigns", value: stats.total, icon: <FaBell /> },
              { label: "Active campaigns", value: stats.active, icon: <FaPowerOff /> },
              { label: "Inactive campaigns", value: stats.inactive, icon: <FaList /> },
              { label: "Notification messages", value: stats.messages, icon: <FaChartBar /> },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-500">{item.label}</p>
                  <span className="text-indigo-500">{item.icon}</span>
                </div>
                <h3 className="mt-3 text-2xl font-bold text-gray-900">
                  {item.value}
                </h3>
              </div>
            ))}
          </div>

          {/* Campaign form */}
          {showForm && (
            <section className="mb-7 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="mb-6 text-lg font-bold text-gray-900">
                {editingId ? "Edit Campaign" : "Create Notification Campaign"}
              </h2>

              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

                  <div className="md:col-span-2">
                    <label className={labelClass}>Campaign Name *</label>
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="e.g. Parent Onboarding"
                      required
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelClass}>Description</label>
                    <textarea
                      name="description"
                      value={form.description}
                      onChange={handleChange}
                      rows={3}
                      className={inputClass}
                      placeholder="Describe the purpose of this campaign..."
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Campaign Type</label>
                    <select
                      name="campaign_type"
                      value={form.campaign_type}
                      onChange={handleChange}
                      className={inputClass}
                    >
                      <option value="ONBOARDING">Onboarding</option>
                      <option value="ENGAGEMENT">Engagement</option>
                      <option value="EDUCATIONAL">Educational</option>
                      <option value="PROMOTIONAL">Promotional</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Trigger</label>
                    <select
                      name="trigger"
                      value={form.trigger}
                      onChange={handleChange}
                      className={inputClass}
                    >
                      <option value="REGISTRATION">Parent Registration</option>
                      <option value="MANUAL">Manual Enrollment</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Target Audience</label>
                    <select
                      name="audience"
                      value={form.audience}
                      onChange={handleChange}
                      className={inputClass}
                    >
                      <option value="ALL_PARENTS">All Parents</option>
                      <option value="ALL_STUDENTS">All Students</option>
                      <option value="INSTRUCTORS">Instructors</option>
                      <option value="ALL_USERS">All Users</option>
                    </select>
                  </div>

                  <div>
                    <label className="mt-2 flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-gray-200 px-4">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={form.is_active}
                        onChange={handleChange}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span className="text-sm font-semibold text-gray-700">
                        Activate immediately
                      </span>
                    </label>
                  </div>
                </div>

                <div className="mt-7 flex justify-end gap-3 border-t border-gray-100 pt-6">
                  <button
                    type="button"
                    onClick={resetForm}
                    disabled={saving}
                    className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {saving && <FaSpinner className="animate-spin" />}
                    {saving ? "Saving..." : editingId ? "Save Changes" : "Create Campaign"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Filters */}
          <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="relative">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search campaigns..."
                  className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
              >
                <option value="ALL">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </section>

          {/* Campaign list */}
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-5">
              <h2 className="font-bold text-gray-900">All Campaigns</h2>
              <p className="mt-1 text-xs text-gray-500">
                {filteredCampaigns.length} campaign(s)
              </p>
            </div>

            {loading ? (
              <div className="p-8 text-center text-gray-500">
                <FaSpinner className="mx-auto mb-3 animate-spin text-xl" />
                Loading campaigns...
              </div>
            ) : filteredCampaigns.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-5 py-4">Campaign</th>
                      <th className="px-5 py-4">Type</th>
                      <th className="px-5 py-4">Audience</th>
                      <th className="px-5 py-4">Messages</th>
                      <th className="px-5 py-4">Enrollments</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {filteredCampaigns.map((campaign) => (
                      <tr key={campaign.id} className="hover:bg-gray-50">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-gray-900">{campaign.name}</p>
                          <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                            {campaign.description || "No description"}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {formatLabel(campaign.campaign_type)}
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {formatLabel(campaign.audience)}
                        </td>

                        <td className="px-5 py-4">
                          {campaign.total_notifications ?? 0}
                        </td>

                        <td className="px-5 py-4">
                          {campaign.total_enrollments ?? 0}
                        </td>

                        <td className="px-5 py-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            campaign.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-600"
                          }`}>
                            {campaign.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1">
                            <button
                              title="Manage notifications"
                              onClick={() => navigate(
                                `/admin/communications/device-campaigns/${campaign.id}/notifications`
                              )}
                              className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                            >
                              <FaBell />
                            </button>

                            <button
                              title="Enroll users"
                              disabled={!campaign.is_active || processingId === campaign.id}
                              onClick={() => handleEnroll(campaign)}
                              className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50 disabled:opacity-40"
                            >
                              <FaUsers />
                            </button>

                            <button
                              title="View analytics"
                              onClick={() => navigate(
                                `/admin/communications/device-campaigns/${campaign.id}/analytics`
                              )}
                              className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                            >
                              <FaChartBar />
                            </button>

                            <button
                              title="Edit campaign"
                              onClick={() => handleEdit(campaign)}
                              className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
                            >
                              <FaEdit />
                            </button>

                            <button
                              title={campaign.is_active ? "Deactivate" : "Activate"}
                              disabled={processingId === campaign.id}
                              onClick={() => handleToggle(campaign)}
                              className="rounded-lg p-2 text-amber-600 hover:bg-amber-50 disabled:opacity-40"
                            >
                              <FaPowerOff />
                            </button>

                            <button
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
              <div className="px-5 py-16 text-center">
                <FaBell className="mx-auto mb-4 text-3xl text-gray-300" />
                <h3 className="font-semibold text-gray-900">No campaigns found</h3>
                <p className="mt-2 text-sm text-gray-500">
                  Create your first device notification campaign.
                </p>
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
