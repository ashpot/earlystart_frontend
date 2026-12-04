
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaEnvelope,
  FaPlus,
  FaEdit,
  FaTrash,
  FaPowerOff,
  FaSave,
  FaSpinner,
  FaClock,
  FaEye,
  FaPaperPlane,
  FaTimes,
} from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { BASE_URL } from "../../config";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";

const API_URL = `${BASE_URL}/api/v1/rest-auth/communications`;

const initialEmail = {
  name: "",
  subject: "",
  preheader: "",
  content_type: "TEMPLATE",
  template_name: "",
  html_content: "",
  text_content: "",
  context_data: "{}",
  delay_minutes: 0,
  sequence_order: 1,
  is_active: true,
};

const formatDelay = (minutes) => {
  const value = Number(minutes || 0);

  if (value === 0) return "Immediately";
  if (value < 60) return `${value} minutes`;
  if (value < 1440) return `${value / 60} hours`;

  const days = value / 1440;
  return `${days} day${days === 1 ? "" : "s"}`;
};

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export default function CampaignEmailsPage() {
  const { id: campaignId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [campaign, setCampaign] = useState(null);
  const [emails, setEmails] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialEmail);

  const [previewEmail, setPreviewEmail] = useState(null);
const [previewLoading, setPreviewLoading] = useState(false);

const [testEmailTarget, setTestEmailTarget] = useState(null);
const [testRecipient, setTestRecipient] = useState("");
const [testSending, setTestSending] = useState(false);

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

  const loadData = useCallback(async () => {
    if (!token) {
      setError("Your session could not be found. Please sign in again.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [campaignResponse, emailResponse] = await Promise.all([
        fetch(`${API_URL}/campaigns/${campaignId}/`, {
          headers: getHeaders(),
        }),
        fetch(`${API_URL}/campaigns/${campaignId}/emails/`, {
          headers: getHeaders(),
        }),
      ]);

      const campaignResult = await campaignResponse.json();
      const emailResult = await emailResponse.json();

      if (!campaignResponse.ok) {
        throw new Error(
          campaignResult.detail ||
          campaignResult.message ||
          "Unable to load campaign."
        );
      }

      if (!emailResponse.ok) {
        throw new Error(
          emailResult.detail ||
          emailResult.message ||
          "Unable to load campaign emails."
        );
      }

      setCampaign(campaignResult.data ?? campaignResult);

      const emailList =
        emailResult.results ||
        emailResult.data?.results ||
        emailResult.data ||
        emailResult;

      setEmails(Array.isArray(emailList) ? emailList : []);
    } catch (err) {
      console.error("Campaign email loading error:", err);
      setError(err.message || "Unable to load campaign emails.");
    } finally {
      setLoading(false);
    }
  }, [campaignId, token, getHeaders]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setForm({
      ...initialEmail,
      sequence_order: emails.length + 1,
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleEdit = (email) => {
    setEditingId(email.id);

    setForm({
      name: email.name || "",
      subject: email.subject || "",
      preheader: email.preheader || "",
      content_type: email.content_type || "TEMPLATE",
      template_name: email.template_name || "",
      html_content: email.html_content || "",
      text_content: email.text_content || "",
      context_data: JSON.stringify(email.context_data || {}, null, 2),
      delay_minutes: email.delay_minutes ?? 0,
      sequence_order: email.sequence_order ?? 1,
      is_active: Boolean(email.is_active),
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

    let contextData;

    try {
      contextData = JSON.parse(form.context_data || "{}");

      if (
        !contextData ||
        typeof contextData !== "object" ||
        Array.isArray(contextData)
      ) {
        throw new Error("Context data must be a JSON object.");
      }
    } catch (err) {
      setError(`Invalid context data: ${err.message}`);
      setSaving(false);
      return;
    }

    const payload = {
      ...form,
      context_data: contextData,
      delay_minutes: Number(form.delay_minutes),
      sequence_order: Number(form.sequence_order),
    };

    if (payload.content_type === "TEMPLATE") {
      payload.html_content = "";
      payload.text_content = "";
    } else {
      payload.template_name = "";
    }

    try {
      const url = editingId
        ? `${API_URL}/campaigns/${campaignId}/emails/${editingId}/`
        : `${API_URL}/campaigns/${campaignId}/emails/`;

      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });

      const result = response.status === 204
        ? {}
        : await response.json();

      if (!response.ok) {
        const messages =
          typeof result === "object" && result !== null
            ? Object.entries(result)
                .map(([field, errors]) => {
                  const message = Array.isArray(errors)
                    ? errors.join(", ")
                    : String(errors);

                  return `${field}: ${message}`;
                })
                .join(" | ")
            : "";

        throw new Error(messages || "Unable to save campaign email.");
      }

      setSuccess(
        editingId
          ? "Campaign email updated successfully."
          : "Campaign email added successfully."
      );

      resetForm();
      await loadData();
    } catch (err) {
      console.error("Campaign email save error:", err);
      setError(err.message || "Unable to save campaign email.");
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async (email) => {
  setPreviewLoading(true);
  setPreviewEmail({
    email,
    data: null,
    error: "",
  });

  try {
    const response = await fetch(
      `${API_URL}/campaigns/${campaignId}/emails/${email.id}/preview/`,
      {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          context: email.context_data || {},
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.detail ||
        result.message ||
        "Unable to generate email preview."
      );
    }

    const previewData = result.data ?? result;

    setPreviewEmail({
      email,
      data: previewData,
      error: "",
    });
  } catch (err) {
    setPreviewEmail({
      email,
      data: null,
      error: err.message,
    });
  } finally {
    setPreviewLoading(false);
  }
};

 const handleSendTest = async (e) => {
  e.preventDefault();

  if (!testEmailTarget || !testRecipient.trim()) {
    return;
  }

  setTestSending(true);
  setError("");
  setSuccess("");

  try {
    const response = await fetch(
      `${API_URL}/campaigns/${campaignId}/emails/${testEmailTarget.id}/send-test/`,
      {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          recipient: testRecipient.trim(),
          context: testEmailTarget.context_data || {},
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.detail ||
        result.message ||
        "Unable to send test email."
      );
    }

    setSuccess(
      result.message ||
      `Test email processed for ${testRecipient}.`
    );

    setTestEmailTarget(null);
    setTestRecipient("");
  } catch (err) {
    setError(err.message || "Unable to send test email.");
  } finally {
    setTestSending(false);
  }
};

  const handleToggle = async (email) => {
    const action = email.is_active ? "deactivate" : "activate";

    if (!window.confirm(`Are you sure you want to ${action} this email?`)) {
      return;
    }

    setProcessingId(email.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/campaigns/${campaignId}/emails/${email.id}/`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({ is_active: !email.is_active }),
      });

      const result = await response.json().catch(() => ({}));

        if (!response.ok) {
        throw new Error(
            result.error ||
            result.detail ||
            result.message ||
            `Unable to ${action} email.`
        );
        }

      setSuccess(`Email ${action}d successfully.`);
      await loadData();
    } catch (err) {
      setError(err.message || `Unable to ${action} email.`);
    } finally {
      setProcessingId(null);
    }
  };

  
const handleDelete = async (email) => {
  if (
    !window.confirm(
      `Delete "${email.name}"? Emails with delivery history cannot be deleted.`
    )
  ) {
    return;
  }

  setProcessingId(email.id);
  setError("");
  setSuccess("");

  try {
    const response = await fetch(
      `${API_URL}/campaigns/${campaignId}/emails/${email.id}/`,
      {
        method: "DELETE",
        headers: getHeaders(),
      }
    );

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.error ||
        result.detail ||
        result.message ||
        "Unable to delete campaign email."
      );
    }

    setSuccess(result.message || "Campaign email deleted successfully.");
    await loadData();
  } catch (err) {
    setError(err.message || "Unable to delete campaign email.");
  } finally {
    setProcessingId(null);
  }
};


  const inputClass =
    "mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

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

          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-indigo-600">
                Communications / Campaign Emails
              </p>

              <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
                {campaign?.name || "Campaign Email Sequence"}
              </h1>

              <p className="mt-2 text-sm text-gray-500">
                Manage the emails and delivery sequence for this campaign.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
                setError("");
                setSuccess("");
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <FaPlus />
              Add Email
            </button>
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

          {/* Campaign information */}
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

                  <span
                    className={`rounded-full px-3 py-2 font-semibold ${
                      campaign.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {campaign.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Email form */}
          {showForm && (
            <section className="mb-7 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-gray-900">
                  {editingId ? "Edit Campaign Email" : "Add Campaign Email"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Configure the email content and its position in the sequence.
                </p>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label className={labelClass}>Email Name *</label>
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="e.g. Welcome Email"
                      required
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Email Subject *</label>
                    <input
                      name="subject"
                      value={form.subject}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="e.g. Welcome to Earlystart!"
                      required
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelClass}>Preheader</label>
                    <input
                      name="preheader"
                      value={form.preheader}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="A short preview shown beside the subject in the inbox"
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Content Type *</label>
                    <select
                      name="content_type"
                      value={form.content_type}
                      onChange={handleChange}
                      className={inputClass}
                    >
                      <option value="TEMPLATE">Existing Template</option>
                      <option value="CUSTOM">Custom HTML</option>
                    </select>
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
                    <label className={labelClass}>Email Status</label>
                    <label className="mt-2 flex min-h-[46px] cursor-pointer items-center gap-3 rounded-xl border border-gray-200 px-4">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={form.is_active}
                        onChange={handleChange}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span className="text-sm text-gray-700">
                        Active email
                      </span>
                    </label>
                  </div>

                  {form.content_type === "TEMPLATE" ? (
                    <div className="md:col-span-2">
                      <label className={labelClass}>
                        Template Name *
                      </label>
                      <input
                        name="template_name"
                        value={form.template_name}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="e.g. emails/welcome_email.html"
                        required
                      />
                      <p className="mt-2 text-xs text-gray-500">
                        Enter the template path available in your Django email templates.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="md:col-span-2">
                        <label className={labelClass}>HTML Email Content *</label>
                        <textarea
                          name="html_content"
                          value={form.html_content}
                          onChange={handleChange}
                          rows={12}
                          className={`${inputClass} font-mono text-xs`}
                          placeholder="<html>...</html>"
                          required
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className={labelClass}>
                          Plain Text Alternative
                        </label>
                        <textarea
                          name="text_content"
                          value={form.text_content}
                          onChange={handleChange}
                          rows={5}
                          className={`${inputClass} font-mono text-xs`}
                          placeholder="Plain text version of the email..."
                        />
                      </div>
                    </>
                  )}

                  <div className="md:col-span-2">
                    <label className={labelClass}>
                      Additional Context (JSON)
                    </label>
                    <textarea
                      name="context_data"
                      value={form.context_data}
                      onChange={handleChange}
                      rows={5}
                      className={`${inputClass} font-mono text-xs`}
                      spellCheck="false"
                    />
                    <p className="mt-2 text-xs text-gray-500">
                      Add extra template variables as a valid JSON object.
                    </p>
                  </div>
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
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <FaSpinner className="animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <FaSave />
                        {editingId ? "Save Changes" : "Add Email"}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Sequence list */}
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-5">
              <h2 className="font-bold text-gray-900">
                Email Sequence
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Emails are scheduled according to their sequence order and delay.
              </p>
            </div>

            {loading ? (
              <div className="space-y-4 p-6">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-16 animate-pulse rounded-lg bg-gray-100"
                  />
                ))}
              </div>
            ) : emails.length ? (
              <div className="divide-y divide-gray-100">
                {[...emails]
                  .sort(
                    (a, b) =>
                      Number(a.sequence_order) - Number(b.sequence_order)
                  )
                  .map((email) => (
                    <div
                      key={email.id}
                      className="flex flex-col gap-4 p-5 transition hover:bg-gray-50 sm:flex-row sm:items-center"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <FaEnvelope size={18} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-bold text-gray-700">
                            #{email.sequence_order}
                          </span>

                          <h3 className="font-semibold text-gray-900">
                            {email.name}
                          </h3>

                          <span
                            className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                              email.is_active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {email.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>

                        <p className="mt-1 truncate text-sm text-gray-600">
                          {email.subject}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
                          <span className="inline-flex items-center gap-1">
                            <FaClock />
                            {formatDelay(email.delay_minutes)}
                          </span>

                          <span>
                            {email.content_type === "CUSTOM"
                              ? "Custom HTML"
                              : "Template"}
                          </span>

                          <span>
                            Created {formatDate(email.created_at)}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
  <button
    type="button"
    title="Preview email"
    onClick={() => handlePreview(email)}
    className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
  >
    <FaEye />
  </button>

  <button
    type="button"
    title="Send test email"
    onClick={() => {
      setTestEmailTarget(email);
      setTestRecipient("");
      setError("");
      setSuccess("");
    }}
    className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
  >
    <FaPaperPlane />
  </button>

  <button
    type="button"
    title="Edit email"
    onClick={() => handleEdit(email)}
    className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
  >
    <FaEdit />
  </button>

  <button
    type="button"
    title={email.is_active ? "Deactivate" : "Activate"}
    disabled={processingId === email.id}
    onClick={() => handleToggle(email)}
    className="rounded-lg p-2 text-amber-600 hover:bg-amber-50 disabled:opacity-40"
  >
    <FaPowerOff />
  </button>

  <button
    type="button"
    title="Delete email"
    disabled={processingId === email.id}
    onClick={() => handleDelete(email)}
    className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-40"
  >
    <FaTrash />
  </button>
</div>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="px-5 py-16 text-center">
                <FaEnvelope className="mx-auto mb-4 text-3xl text-gray-300" />
                <h3 className="font-semibold text-gray-900">
                  No emails in this campaign
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                  Add your first email to start building this campaign sequence.
                </p>
              </div>
            )}
          </section>

          {/* Email Preview Modal */}
{previewEmail && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
    <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
      <div className="flex items-center justify-between border-b p-5">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Email Preview
          </h2>
          <p className="text-sm text-gray-500">
            {previewEmail.email.name}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPreviewEmail(null)}
          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
        >
          <FaTimes />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {previewLoading ? (
          <div className="flex items-center justify-center gap-3 py-20 text-gray-500">
            <FaSpinner className="animate-spin" />
            Generating preview...
          </div>
        ) : previewEmail.error ? (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {previewEmail.error}
          </div>
        ) : previewEmail.data ? (
          <>
            <div className="mb-5 space-y-2 rounded-xl bg-gray-50 p-4">
              <p className="text-sm">
                <strong>Subject:</strong>{" "}
                {previewEmail.data.subject}
              </p>

              <p className="text-sm">
                <strong>Preheader:</strong>{" "}
                {previewEmail.data.preheader || "—"}
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border">
              <iframe
                title="Rendered email preview"
                srcDoc={previewEmail.data.html_content || ""}
                sandbox=""
                className="h-[600px] w-full bg-white"
              />
            </div>

            {previewEmail.data.text_content && (
              <details className="mt-5 rounded-xl border p-4">
                <summary className="cursor-pointer text-sm font-semibold">
                  View plain text version
                </summary>

                <pre className="mt-4 whitespace-pre-wrap text-sm text-gray-600">
                  {previewEmail.data.text_content}
                </pre>
              </details>
            )}
          </>
        ) : null}
      </div>

      <div className="flex justify-end border-t p-4">
        <button
          type="button"
          onClick={() => setPreviewEmail(null)}
          className="rounded-xl bg-gray-100 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-200"
        >
          Close
        </button>
      </div>
    </div>
  </div>
)}

{/* Send Test Email Modal */}
{testEmailTarget && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
    <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
      <div className="flex items-center justify-between border-b p-5">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Send Test Email
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {testEmailTarget.name}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTestEmailTarget(null)}
          disabled={testSending}
          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
        >
          <FaTimes />
        </button>
      </div>

      <form onSubmit={handleSendTest} className="p-5">
        <label className="text-sm font-semibold text-gray-700">
          Recipient Email Address
        </label>

        <input
          type="email"
          value={testRecipient}
          onChange={(e) => setTestRecipient(e.target.value)}
          placeholder="you@example.com"
          required
          className={inputClass}
        />

        <p className="mt-3 text-xs text-gray-500">
          This sends a test copy of this campaign email. It will not
          enroll anyone or create a campaign delivery record.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setTestEmailTarget(null)}
            disabled={testSending}
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={testSending || !testRecipient.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {testSending ? (
              <>
                <FaSpinner className="animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <FaPaperPlane />
                Send Test
              </>
            )}
          </button>
        </div>
      </form>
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
