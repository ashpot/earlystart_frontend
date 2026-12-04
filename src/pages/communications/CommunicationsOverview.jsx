
import React, { useCallback, useEffect, useState } from "react";
import {
  FaEnvelope,
  FaPaperPlane,
  FaUsers,
  FaBullhorn,
  FaRedo,
  FaCheckCircle,
  FaClock,
  FaExclamationCircle,
  FaBan,
} from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { BASE_URL } from "../../config";

import Sidebar from "../../components/dashboard/shared/Sidebar";
import CollapsedSidebar from "../../components/dashboard/shared/CollapsedSidebar";
import DashboardNavbar from "../../components/dashboard/shared/DashboardNavbar";

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("en-NG");

function MetricCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <h3 className="mt-3 text-3xl font-bold text-gray-900">
            {typeof value === "number" ? formatNumber(value) : value}
            </h3>
          <p className="mt-2 text-xs text-gray-500">{description}</p>
        </div>

        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${color}`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

function StatusRow({ label, value, icon: Icon, color }) {
  return (
    <div className="flex items-center justify-between border-b border-gray-100 py-3 last:border-0">
      <div className="flex items-center gap-3">
        <Icon className={color} />
        <span className="text-sm text-gray-600">{label}</span>
      </div>
      <span className="text-sm font-semibold text-gray-900">
        {formatNumber(value)}
      </span>
    </div>
  );
}

export default function CommunicationsOverview() {
  const { token } = useAuth();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((previous) => !previous);
  }, []);

  const loadAnalytics = useCallback(async () => {
    if (!token) {
      setError("Your session could not be found. Please sign in again.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${BASE_URL}/api/v1/rest-auth/communications/analytics/`,
        {
          method: "GET",
          headers: {
            Authorization: `Token ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error("You do not have permission to access communications analytics.");
        }

        throw new Error(`Unable to load analytics (HTTP ${response.status}).`);
      }

      const result = await response.json();
      setAnalytics(result?.data ?? result);
    } catch (err) {
      console.error("Communications analytics error:", err);
      setError(err.message || "Unable to load communications analytics.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const campaigns = analytics?.campaigns || {};
  const enrollments = analytics?.enrollments || {};
  const deliveries = analytics?.deliveries || {};
  const performance = analytics?.campaign_performance || [];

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
          {/* Page heading */}
          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-indigo-600">
                Earlystart Administration
              </p>
              <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
                Communications
              </h1>
              <p className="mt-2 text-sm text-gray-500">
                Monitor email campaigns, enrollments and delivery performance.
              </p>
            </div>

            <button
              type="button"
              onClick={loadAnalytics}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-60"
            >
              <FaRedo className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4">
              <p className="text-sm text-red-700">{error}</p>
              <button
                onClick={loadAnalytics}
                className="text-sm font-semibold text-red-700 underline"
              >
                Try again
              </button>
            </div>
          )}

          {/* Main metrics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Total Campaigns"
              value={loading ? "—" : campaigns.total}
              description={`${campaigns.active || 0} active campaigns`}
              icon={FaBullhorn}
              color="bg-blue-50 text-blue-600"
            />

            <MetricCard
              title="Total Enrollments"
              value={loading ? "—" : enrollments.total}
              description={`${enrollments.active || 0} active enrollments`}
              icon={FaUsers}
              color="bg-purple-50 text-purple-600"
            />

            <MetricCard
              title="Emails Sent"
              value={loading ? "—" : deliveries.sent}
              description={`${deliveries.pending || 0} pending deliveries`}
              icon={FaPaperPlane}
              color="bg-emerald-50 text-emerald-600"
            />

            <MetricCard
              title="Delivery Rate"
              value={loading ? "—" : `${deliveries.delivery_rate || 0}%`}
              description={`${deliveries.failed || 0} failed deliveries`}
              icon={FaEnvelope}
              color="bg-amber-50 text-amber-600"
            />
          </div>

          {/* Delivery status and campaign summary */}
          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-bold text-gray-900">
                Email Delivery Status
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Current status of all campaign email deliveries.
              </p>

              <div className="mt-4">
                <StatusRow
                  label="Sent"
                  value={deliveries.sent}
                  icon={FaCheckCircle}
                  color="text-emerald-600"
                />
                <StatusRow
                  label="Pending"
                  value={deliveries.pending}
                  icon={FaClock}
                  color="text-amber-500"
                />
                <StatusRow
                  label="Processing"
                  value={deliveries.processing}
                  icon={FaRedo}
                  color="text-blue-500"
                />
                <StatusRow
                  label="Failed"
                  value={deliveries.failed}
                  icon={FaExclamationCircle}
                  color="text-red-500"
                />
                <StatusRow
                  label="Skipped"
                  value={deliveries.skipped}
                  icon={FaBan}
                  color="text-gray-400"
                />
              </div>
            </section>

            <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-bold text-gray-900">
                Campaign Summary
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Overview of campaign activity.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-sm text-blue-700">Active campaigns</p>
                  <p className="mt-2 text-3xl font-bold text-blue-800">
                    {loading ? "—" : formatNumber(campaigns.active)}
                  </p>
                </div>

                <div className="rounded-xl bg-gray-50 p-4">
                  <p className="text-sm text-gray-600">Inactive campaigns</p>
                  <p className="mt-2 text-3xl font-bold text-gray-800">
                    {loading ? "—" : formatNumber(campaigns.inactive)}
                  </p>
                </div>

                <div className="rounded-xl bg-purple-50 p-4">
                  <p className="text-sm text-purple-700">Completed enrollments</p>
                  <p className="mt-2 text-3xl font-bold text-purple-800">
                    {loading ? "—" : formatNumber(enrollments.completed)}
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-4">
                  <p className="text-sm text-amber-700">Total deliveries</p>
                  <p className="mt-2 text-3xl font-bold text-amber-800">
                    {loading ? "—" : formatNumber(deliveries.total)}
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Campaign performance */}
          <section className="mt-6 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-5 sm:p-6">
              <h2 className="text-base font-bold text-gray-900">
                Campaign Performance
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Enrollment and email delivery performance by campaign.
              </p>
            </div>

            {loading ? (
              <div className="space-y-4 p-6">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-12 animate-pulse rounded-lg bg-gray-100"
                  />
                ))}
              </div>
            ) : performance.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-6 py-4">Campaign</th>
                      <th className="px-6 py-4">Type</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Enrollments</th>
                      <th className="px-6 py-4">Emails Sent</th>
                      <th className="px-6 py-4">Delivery Rate</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {performance.map((campaign) => (
                      <tr
                        key={campaign.campaign_id}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-6 py-4 font-semibold text-gray-900">
                          {campaign.campaign_name}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {campaign.campaign_type}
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
                        <td className="px-6 py-4 text-gray-700">
                          {formatNumber(campaign.enrollments?.total)}
                        </td>
                        <td className="px-6 py-4 text-gray-700">
                          {formatNumber(campaign.deliveries?.sent)}
                        </td>
                        <td className="px-6 py-4 font-semibold text-gray-700">
                          {campaign.deliveries?.delivery_rate || 0}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-gray-500">
                No campaign performance data available yet.
              </div>
            )}
          </section>

          <footer className="mt-8 pb-4 text-center text-xs text-gray-400">
            Earlystart Communications
          </footer>
        </main>
      </div>
    </div>
  );
}
