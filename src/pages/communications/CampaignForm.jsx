
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft, FaSave, FaSpinner } from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { BASE_URL } from "../../config";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";

const API_URL = `${BASE_URL}/api/v1/rest-auth/communications`;

const initialForm = {
  name: "",
  description: "",
  campaign_type: "ONBOARDING",
  trigger: "REGISTRATION",
  audience: "ALL_PARENTS",
  is_active: true,
};

const campaignTypeOptions = [
  { value: "ONBOARDING", label: "Onboarding" },
  { value: "ENGAGEMENT", label: "Engagement" },
  { value: "EDUCATIONAL", label: "Educational" },
  { value: "PROMOTIONAL", label: "Promotional" },
];

const audienceOptions = [
  { value: "ALL_PARENTS", label: "All Parents" },
  { value: "NO_CHILD", label: "Parents Without Children" },
  { value: "FREE_USERS", label: "Free Users" },
  { value: "PRO_USERS", label: "PRO Users" },
  { value: "INACTIVE", label: "Inactive Users" },
];

export default function CampaignForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const isEditing = Boolean(id);

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((previous) => !previous);
  }, []);

  const headers = {
    Authorization: `Token ${token}`,
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  const loadCampaign = useCallback(async () => {
    if (!id || !token) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/campaigns/${id}/`, {
        headers,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || result.message || "Unable to load campaign."
        );
      }

      const campaign = result.data ?? result;

      setForm({
        name: campaign.name || "",
        description: campaign.description || "",
        campaign_type: campaign.campaign_type || "ONBOARDING",
        trigger: campaign.trigger || "REGISTRATION",
        audience: campaign.audience || "ALL_PARENTS",
        is_active: Boolean(campaign.is_active),
      });
    } catch (err) {
      setError(err.message || "Unable to load campaign.");
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    loadCampaign();
  }, [loadCampaign]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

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
      const url = isEditing
        ? `${API_URL}/campaigns/${id}/`
        : `${API_URL}/campaigns/`;

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers,
        body: JSON.stringify(form),
      });

      const result = response.status === 204
        ? {}
        : await response.json();

      if (!response.ok) {
        if (typeof result === "object" && result !== null) {
          const messages = Object.entries(result)
            .map(([field, errors]) => {
              const value = Array.isArray(errors)
                ? errors.join(", ")
                : String(errors);

              return `${field}: ${value}`;
            })
            .join(" | ");

          throw new Error(messages || "Unable to save campaign.");
        }

        throw new Error("Unable to save campaign.");
      }

      setSuccess(
        isEditing
          ? "Campaign updated successfully."
          : "Campaign created successfully."
      );

      setTimeout(() => {
        navigate("/admin/communications/campaigns");
      }, 800);
    } catch (err) {
      setError(err.message || "Something went wrong while saving.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  const labelClass = "text-sm font-semibold text-gray-700";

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

        <main className="px-4 py-6 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate("/admin/communications/campaigns")}
            className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-indigo-600"
          >
            <FaArrowLeft />
            Back to campaigns
          </button>

          <div className="mb-7">
            <p className="text-sm font-medium text-indigo-600">
              Communications
            </p>
            <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
              {isEditing ? "Edit Campaign" : "Create Campaign"}
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Configure the campaign settings and target audience.
            </p>
          </div>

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

          {loading ? (
            <div className="rounded-2xl border border-gray-100 bg-white p-8 text-center text-sm text-gray-500 shadow-sm">
              <FaSpinner className="mx-auto mb-3 animate-spin text-xl" />
              Loading campaign...
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="max-w-4xl rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-8">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label htmlFor="name" className={labelClass}>
                      Campaign Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      value={form.name}
                      onChange={handleChange}
                      placeholder="e.g. Earlystart Parent Onboarding"
                      className={inputClass}
                      required
                      maxLength={255}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="description" className={labelClass}>
                      Description
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      value={form.description}
                      onChange={handleChange}
                      rows={4}
                      placeholder="Describe the purpose of this campaign..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="campaign_type" className={labelClass}>
                      Campaign Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="campaign_type"
                      name="campaign_type"
                      value={form.campaign_type}
                      onChange={handleChange}
                      className={inputClass}
                      required
                    >
                      {campaignTypeOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="trigger" className={labelClass}>
                      Campaign Trigger <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="trigger"
                      name="trigger"
                      value={form.trigger}
                      onChange={handleChange}
                      className={inputClass}
                      required
                    >
                      <option value="REGISTRATION">
                        When a parent registers
                      </option>
                      <option value="MANUAL">
                        Manual enrollment
                      </option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="audience" className={labelClass}>
                      Target Audience <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="audience"
                      name="audience"
                      value={form.audience}
                      onChange={handleChange}
                      className={inputClass}
                      required
                    >
                      {audienceOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-2 text-xs text-gray-500">
                      Audience selection determines which parents can be
                      enrolled in this campaign.
                    </p>
                  </div>

                  <div className="md:col-span-2">
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-4">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={form.is_active}
                        onChange={handleChange}
                        className="mt-1 h-4 w-4 accent-indigo-600"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-gray-800">
                          Activate campaign
                        </span>
                        <span className="mt-1 block text-xs text-gray-500">
                          Active campaigns can enroll eligible parents and
                          process scheduled emails.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-6">
                  <button
                    type="button"
                    onClick={() =>
                      navigate("/admin/communications/campaigns")
                    }
                    className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving || !token}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <FaSpinner className="animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <FaSave />
                        {isEditing ? "Save Changes" : "Create Campaign"}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}

          <footer className="mt-8 pb-4 text-center text-xs text-gray-400">
            Earlystart Communications
          </footer>
        </main>
      </div>
    </div>
  );
}
