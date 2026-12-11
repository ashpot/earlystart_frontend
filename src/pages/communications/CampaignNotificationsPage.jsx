
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaBell,
  FaPlus,
  FaEdit,
  FaTrash,
  FaPowerOff,
  FaSave,
  FaSpinner,
  FaClock,
  FaPaperPlane,
  FaTimes,
  FaLink,
  FaImage,
} from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { deviceCampaignService } from "../../services/deviceCampaignService";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";

const initialNotification = {
  name: "",
  title: "",
  body: "",
  image: "",
  deep_link: "",
  delay_minutes: 0,
  sequence_order: 1,
  is_active: true,
  delivery_conditions: {
    match: "ALL",
    conditions: [],
  },
};

const formatDelay = (minutes) => {
  const value = Number(minutes || 0);

  if (value === 0) return "Immediately";
  if (value < 60) return `${value} minutes`;
  if (value < 1440) return `${value / 60} hours`;

  const days = value / 1440;
  return `${days} day${days === 1 ? "" : "s"}`;
};

const DELIVERY_CONDITION_OPTIONS = [
  {
    value: "HAS_CHILD",
    label: "Has at least one child",
    description: "The parent has added a student profile.",
  },
  {
    value: "NO_CHILD",
    label: "Has no children",
    description: "The parent has not added any student profiles.",
  },
  {
    value: "SUBSCRIBED",
    label: "Has an active Pro subscription",
    description: "The parent is currently on the Pro plan.",
  },
  {
    value: "NOT_SUBSCRIBED",
    label: "Does not have an active Pro subscription",
    description: "The parent is on Free or their Pro subscription has expired.",
  },
];

const normalizeDeliveryConditions = (value) => {
  const validValues = DELIVERY_CONDITION_OPTIONS.map((item) => item.value);
  const conditions = Array.isArray(value?.conditions)
    ? value.conditions.filter((item) => validValues.includes(item))
    : [];

  return {
    match: value?.match === "ANY" ? "ANY" : "ALL",
    conditions: [...new Set(conditions)],
  };
};

const getDeliveryConditionSummary = (value) => {
  const rules = normalizeDeliveryConditions(value);

  if (!rules.conditions.length) return "All enrolled users";

  const labels = rules.conditions
    .map((condition) =>
      DELIVERY_CONDITION_OPTIONS.find((item) => item.value === condition)?.label
    )
    .filter(Boolean);

  return `${rules.match === "ALL" ? "All" : "Any"}: ${labels.join(
    rules.match === "ALL" ? " + " : " OR "
  )}`;
};

const unwrapList = (result) =>
  result.results ||
  result.data?.results ||
  result.data ||
  result ||
  [];

export default function CampaignNotificationsPage() {
  const { id: campaignId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [collapsed, setCollapsed] = useState(false);

  const [campaign, setCampaign] = useState(null);
  const [notifications, setNotifications] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [testSendingId, setTestSendingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialNotification);

  const [preview, setPreview] = useState(null);

  const toggleSidebar = useCallback(() => {
    setCollapsed((previous) => !previous);
  }, []);

  const loadData = useCallback(async () => {
    if (!token) {
      setError("Your session could not be found. Please sign in again.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [campaignResult, notificationResult] = await Promise.all([
        deviceCampaignService.getCampaign(token, campaignId),
        deviceCampaignService.getNotifications(token, campaignId),
      ]);

      setCampaign(campaignResult.data ?? campaignResult);

      const list = unwrapList(notificationResult);
      setNotifications(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Notification campaign loading error:", err);
      setError(err.message || "Unable to load campaign notifications.");
    } finally {
      setLoading(false);
    }
  }, [campaignId, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setForm({
      ...initialNotification,
      delivery_conditions: {
        match: "ALL",
        conditions: [],
      },
      sequence_order: notifications.length + 1,
    });

    setEditingId(null);
    setShowForm(false);
  };

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleDeliveryConditionChange = (condition, checked) => {
    setForm((previous) => {
      const current = normalizeDeliveryConditions(
        previous.delivery_conditions
      );
      const conditions = checked
        ? [...current.conditions, condition]
        : current.conditions.filter((item) => item !== condition);

      return {
        ...previous,
        delivery_conditions: {
          ...current,
          conditions,
        },
      };
    });
  };

  const handleEdit = (notification) => {
    setEditingId(notification.id);

    setForm({
      name: notification.name || "",
      title: notification.title || "",
      body: notification.body || "",
      image: notification.image || "",
      deep_link: notification.deep_link || "",
      delay_minutes: notification.delay_minutes ?? 0,
      sequence_order: notification.sequence_order ?? 1,
      is_active: Boolean(notification.is_active),
      delivery_conditions: normalizeDeliveryConditions(
        notification.delivery_conditions
      ),
    });

    setShowForm(true);
    setError("");
    setSuccess("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...form,
      campaign: Number(campaignId),
      delay_minutes: Number(form.delay_minutes),
      sequence_order: Number(form.sequence_order),
      image: form.image.trim(),
      deep_link: form.deep_link.trim(),
      delivery_conditions: normalizeDeliveryConditions(
        form.delivery_conditions
      ),
    };

    try {
      if (editingId) {
        await deviceCampaignService.updateNotification(
          token,
          editingId,
          payload
        );
      } else {
        await deviceCampaignService.createNotification(token, payload);
      }

      setSuccess(
        editingId
          ? "Notification updated successfully."
          : "Notification added successfully."
      );

      resetForm();
      await loadData();
    } catch (err) {
      console.error("Notification save error:", err);
      setError(err.message || "Unable to save notification.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestSend = async (notification) => {
    if (!window.confirm(
      `Send a test notification to your registered devices?\n\n${notification.title}`
    )) return;

    setTestSendingId(notification.id);
    setError("");
    setSuccess("");

    try {
      const result = await deviceCampaignService.testSend(
        token,
        notification.id
      );

      setSuccess(
        `${result.message || "Test notification processed."} ` +
        `Devices: ${result.device_count ?? 0}, ` +
        `Successful: ${result.success_count ?? 0}, ` +
        `Failed: ${result.failure_count ?? 0}.`
      );
    } catch (err) {
      setError(err.message || "Unable to send test notification.");
    } finally {
      setTestSendingId(null);
    }
  };

  const handleToggle = async (notification) => {
    const action = notification.is_active ? "deactivate" : "activate";

    if (!window.confirm(
      `Are you sure you want to ${action} this notification?`
    )) return;

    setProcessingId(notification.id);
    setError("");
    setSuccess("");

    try {
      await deviceCampaignService.updateNotification(
        token,
        notification.id,
        { is_active: !notification.is_active }
      );

      setSuccess(`Notification ${action}d successfully.`);
      await loadData();
    } catch (err) {
      setError(err.message || `Unable to ${action} notification.`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (notification) => {
    if (!window.confirm(
      `Delete "${notification.name}"? Notifications with delivery history cannot be deleted.`
    )) return;

    setProcessingId(notification.id);
    setError("");
    setSuccess("");

    try {
      await deviceCampaignService.deleteNotification(
        token,
        notification.id
      );

      setSuccess("Notification deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to delete notification.");
    } finally {
      setProcessingId(null);
    }
  };

  const inputClass =
    "mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  const labelClass = "text-sm font-semibold text-gray-700";

  return (
    <div className="min-h-screen bg-gray-50">
      <aside className={`fixed inset-y-0 left-0 z-40 hidden overflow-y-auto border-r border-gray-100 bg-white md:block ${
        collapsed ? "w-20" : "w-60"
      }`}>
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

          <button
            onClick={() => navigate("/admin/communications/device-campaigns")}
            className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-indigo-600"
          >
            <FaArrowLeft />
            Back to campaigns
          </button>

          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-indigo-600">
                Communications / Device Campaigns
              </p>

              <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
                {campaign?.name || "Notification Sequence"}
              </h1>

              <p className="mt-2 text-sm text-gray-500">
                Manage notification messages and their automated delivery sequence.
              </p>
            </div>

            <button
              onClick={() => {
                resetForm();
                setShowForm(true);
                setError("");
                setSuccess("");
              }}
              disabled={Boolean(campaign && notifications.length > 0 && false)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <FaPlus />
              Add Notification
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-5 flex items-center justify-between rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
              {error}
              <button onClick={() => setError("")}><FaTimes /></button>
            </div>
          )}

          {success && (
            <div role="status" className="mb-5 flex items-center justify-between rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-700">
              {success}
              <button onClick={() => setSuccess("")}><FaTimes /></button>
            </div>
          )}

          {campaign && (
            <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                    Campaign information
                  </p>
                  <h2 className="mt-2 text-lg font-bold text-gray-900">
                    {campaign.name}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {campaign.description || "No description provided."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-indigo-50 px-3 py-2 font-semibold text-indigo-700">
                    {campaign.campaign_type}
                  </span>
                  <span className={`rounded-full px-3 py-2 font-semibold ${
                    campaign.is_active
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-gray-100 text-gray-600"
                  }`}>
                    {campaign.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Notification form */}
          {showForm && (
            <section className="mb-7 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-gray-900">
                  {editingId ? "Edit Notification" : "Add Campaign Notification"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Configure the push notification and its delivery timing.
                </p>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

                  <div>
                    <label className={labelClass}>Notification Name *</label>
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="e.g. Welcome Message"
                      required
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Notification Title *</label>
                    <input
                      name="title"
                      value={form.title}
                      onChange={handleChange}
                      maxLength={300}
                      className={inputClass}
                      placeholder="e.g. Welcome to Earlystart!"
                      required
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelClass}>Message Body *</label>
                    <textarea
                      name="body"
                      value={form.body}
                      onChange={handleChange}
                      rows={4}
                      className={inputClass}
                      placeholder="Write your notification message..."
                      required
                    />
                    <p className="mt-1 text-xs text-gray-400">
                      {form.body.length} characters
                    </p>
                  </div>

                  <div>
                    <label className={labelClass}>
                      <FaImage className="mr-1 inline" />
                      Image URL (Optional)
                    </label>
                    <input
                      type="url"
                      name="image"
                      value={form.image}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="https://..."
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      <FaLink className="mr-1 inline" />
                      Deep Link (Optional)
                    </label>
                    <input
                      name="deep_link"
                      value={form.deep_link}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="earlystart://courses"
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Sequence Order *</label>
                    <input
                      type="number"
                      name="sequence_order"
                      min="1"
                      value={form.sequence_order}
                      onChange={handleChange}
                      className={inputClass}
                      required
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      Delay After Enrollment (Minutes)
                    </label>
                    <input
                      type="number"
                      name="delay_minutes"
                      min="0"
                      value={form.delay_minutes}
                      onChange={handleChange}
                      className={inputClass}
                    />
                    <p className="mt-2 text-xs text-gray-500">
                      {formatDelay(form.delay_minutes)}
                    </p>
                  </div>

                  <div>
                    <label className="mt-2 flex min-h-[46px] cursor-pointer items-center gap-3 rounded-xl border border-gray-200 px-4">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={form.is_active}
                        onChange={handleChange}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span className="text-sm text-gray-700">
                        Active notification
                      </span>
                    </label>
                  </div>

                  {/* Condition-based delivery */}
                  <div className="md:col-span-2 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5">
                    <div className="mb-4">
                      <h3 className="font-semibold text-gray-900">
                        Delivery Conditions
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        Choose which enrolled parents should receive this
                        notification. Leave all conditions unchecked to send
                        it to everyone in the campaign audience.
                      </p>
                    </div>

                    <div className="mb-4 max-w-sm">
                      <label className={labelClass}>
                        Condition matching
                      </label>
                      <select
                        value={
                          form.delivery_conditions?.match === "ANY"
                            ? "ANY"
                            : "ALL"
                        }
                        onChange={(e) =>
                          setForm((previous) => ({
                            ...previous,
                            delivery_conditions: {
                              ...normalizeDeliveryConditions(
                                previous.delivery_conditions
                              ),
                              match: e.target.value,
                            },
                          }))
                        }
                        className={inputClass}
                      >
                        <option value="ALL">All conditions must be met</option>
                        <option value="ANY">At least one condition must be met</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {DELIVERY_CONDITION_OPTIONS.map((condition) => {
                        const selected =
                          form.delivery_conditions?.conditions?.includes(
                            condition.value
                          ) || false;

                        return (
                          <label
                            key={condition.value}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                              selected
                                ? "border-indigo-300 bg-white"
                                : "border-gray-200 bg-white hover:border-indigo-200"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={(e) =>
                                handleDeliveryConditionChange(
                                  condition.value,
                                  e.target.checked
                                )
                              }
                              className="mt-1 h-4 w-4 accent-indigo-600"
                            />
                            <span>
                              <span className="block text-sm font-semibold text-gray-800">
                                {condition.label}
                              </span>
                              <span className="mt-1 block text-xs text-gray-500">
                                {condition.description}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="mt-4 rounded-xl border border-indigo-100 bg-white px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                        Current targeting
                      </p>
                      <p className="mt-1 text-sm font-medium text-gray-800">
                        {getDeliveryConditionSummary(
                          form.delivery_conditions
                        )}
                      </p>
                    </div>
                  </div>

                  {form.image && (
                    <div className="md:col-span-2">
                      <p className={labelClass}>Image Preview</p>
                      <img
                        src={form.image}
                        alt="Notification preview"
                        className="mt-2 max-h-48 rounded-xl border border-gray-100 object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-6">
                  <button
                    type="button"
                    onClick={resetForm}
                    disabled={saving}
                    className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <FaSpinner className="animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <FaSave />
                        {editingId ? "Save Changes" : "Add Notification"}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Sequence */}
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-5">
              <h2 className="font-bold text-gray-900">
                Notification Sequence
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Messages are scheduled according to their configured delay after enrollment.
              </p>
            </div>

            {loading ? (
              <div className="p-8 text-center text-gray-500">
                <FaSpinner className="mx-auto mb-3 animate-spin text-xl" />
                Loading notifications...
              </div>
            ) : notifications.length ? (
              <div className="divide-y divide-gray-100">
                {[...notifications]
                  .sort((a, b) => a.sequence_order - b.sequence_order)
                  .map((notification) => (
                    <div
                      key={notification.id}
                      className="flex flex-col gap-4 p-5 hover:bg-gray-50 sm:flex-row sm:items-center"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <FaBell size={18} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-bold text-gray-700">
                            #{notification.sequence_order}
                          </span>

                          <h3 className="font-semibold text-gray-900">
                            {notification.name}
                          </h3>

                          <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                            notification.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-500"
                          }`}>
                            {notification.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>

                        <p className="mt-1 truncate text-sm font-medium text-gray-700">
                          {notification.title}
                        </p>

                        <p className="mt-1 line-clamp-2 text-sm text-gray-500">
                          {notification.body}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
                          <span className="inline-flex items-center gap-1">
                            <FaClock />
                            {formatDelay(notification.delay_minutes)}
                          </span>

                          {notification.image && (
                            <span className="inline-flex items-center gap-1">
                              <FaImage /> Image attached
                            </span>
                          )}

                          {notification.deep_link && (
                            <span className="inline-flex items-center gap-1">
                              <FaLink /> Deep link
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-xs text-indigo-600">
                          <span className="font-semibold">Delivery:</span>{" "}
                          {getDeliveryConditionSummary(
                            notification.delivery_conditions
                          )}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          title="Preview notification"
                          onClick={() => setPreview(notification)}
                          className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <FaBell />
                        </button>

                        <button
                          title="Send test notification"
                          disabled={testSendingId === notification.id}
                          onClick={() => handleTestSend(notification)}
                          className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50 disabled:opacity-40"
                        >
                          {testSendingId === notification.id
                            ? <FaSpinner className="animate-spin" />
                            : <FaPaperPlane />}
                        </button>

                        <button
                          title="Edit notification"
                          onClick={() => handleEdit(notification)}
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                        >
                          <FaEdit />
                        </button>

                        <button
                          title="Activate/deactivate"
                          disabled={processingId === notification.id}
                          onClick={() => handleToggle(notification)}
                          className="rounded-lg p-2 text-amber-600 hover:bg-amber-50 disabled:opacity-40"
                        >
                          <FaPowerOff />
                        </button>

                        <button
                          title="Delete notification"
                          disabled={processingId === notification.id}
                          onClick={() => handleDelete(notification)}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-40"
                        >
                          <FaTrash />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="px-5 py-16 text-center">
                <FaBell className="mx-auto mb-4 text-3xl text-gray-300" />
                <h3 className="font-semibold text-gray-900">
                  No notifications in this campaign
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                  Add your first notification to build the campaign sequence.
                </p>
              </div>
            )}
          </section>

          <footer className="mt-8 pb-4 text-center text-xs text-gray-400">
            Earlystart Communications
          </footer>
        </main>
      </div>

      {/* Notification preview */}
      {preview && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPreview(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-bold text-gray-900">
                Notification Preview
              </h2>
              <button
                onClick={() => setPreview(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <FaTimes />
              </button>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <FaBell />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-gray-400">
                    Earlystart
                  </p>
                  <h3 className="mt-1 font-bold text-gray-900">
                    {preview.title}
                  </h3>
                  <p className="mt-1 text-sm text-gray-600">
                    {preview.body}
                  </p>
                </div>
              </div>

              {preview.image && (
                <img
                  src={preview.image}
                  alt=""
                  className="mt-4 max-h-48 w-full rounded-xl object-cover"
                />
              )}
            </div>

            {preview.deep_link && (
              <p className="mt-4 break-all text-xs text-gray-500">
                Deep link: {preview.deep_link}
              </p>
            )}

            <button
              onClick={() => setPreview(null)}
              className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
