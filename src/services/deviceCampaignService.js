
import { BASE_URL } from "../config";

const API_URL = `${BASE_URL}/api/v1/rest-auth/communications`;

const getHeaders = (token) => ({
  Authorization: `Token ${token}`,
  Accept: "application/json",
  "Content-Type": "application/json",
});

const request = async (url, token, options = {}) => {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...getHeaders(token),
      ...options.headers,
    },
  });

  const result = response.status === 204
    ? {}
    : await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      result.detail ||
      result.message ||
      Object.entries(result)
        .map(([key, value]) =>
          `${key}: ${Array.isArray(value) ? value.join(", ") : value}`
        )
        .join(" | ") ||
      `Request failed (HTTP ${response.status}).`;

    throw new Error(message);
  }

  return result;
};

const jsonBody = (data) => ({
  body: JSON.stringify(data),
});

export const deviceCampaignService = {

  // ==========================================
  // CAMPAIGNS
  // ==========================================

  getCampaigns: (token, params = {}) => {
    const query = new URLSearchParams(params).toString();

    return request(
      `${API_URL}/device-campaigns/${query ? `?${query}` : ""}`,
      token
    );
  },

  getCampaign: (token, id) =>
    request(`${API_URL}/device-campaigns/${id}/`, token),

  createCampaign: (token, data) =>
    request(
      `${API_URL}/device-campaigns/`,
      token,
      { method: "POST", ...jsonBody(data) }
    ),

  updateCampaign: (token, id, data) =>
    request(
      `${API_URL}/device-campaigns/${id}/`,
      token,
      { method: "PATCH", ...jsonBody(data) }
    ),

  deleteCampaign: (token, id) =>
    request(
      `${API_URL}/device-campaigns/${id}/`,
      token,
      { method: "DELETE" }
    ),

  activateCampaign: (token, id) =>
    request(
      `${API_URL}/device-campaigns/${id}/activate/`,
      token,
      { method: "POST" }
    ),

  deactivateCampaign: (token, id) =>
    request(
      `${API_URL}/device-campaigns/${id}/deactivate/`,
      token,
      { method: "POST" }
    ),

  enrollCampaign: (token, id) =>
    request(
      `${API_URL}/device-campaigns/${id}/enroll/`,
      token,
      { method: "POST" }
    ),

  getAnalytics: (token, id) =>
    request(
      `${API_URL}/device-campaigns/${id}/analytics/`,
      token
    ),

  // ==========================================
  // CAMPAIGN NOTIFICATIONS
  // ==========================================

  getNotifications: (token, campaignId) =>
    request(
      `${API_URL}/campaign-notifications/?campaign=${campaignId}`,
      token
    ),

  createNotification: (token, data) =>
    request(
      `${API_URL}/campaign-notifications/`,
      token,
      { method: "POST", ...jsonBody(data) }
    ),

  updateNotification: (token, id, data) =>
    request(
      `${API_URL}/campaign-notifications/${id}/`,
      token,
      { method: "PATCH", ...jsonBody(data) }
    ),

  deleteNotification: (token, id) =>
    request(
      `${API_URL}/campaign-notifications/${id}/`,
      token,
      { method: "DELETE" }
    ),

  testSend: (token, id) =>
    request(
      `${API_URL}/campaign-notifications/${id}/test-send/`,
      token,
      { method: "POST" }
    ),

  // ==========================================
  // ENROLLMENTS
  // ==========================================

  getEnrollments: (token, campaignId, params = {}) => {
    const query = new URLSearchParams(params).toString();

    return request(
      `${API_URL}/device-campaigns/${campaignId}/enrollments/${query ? `?${query}` : ""}`,
      token
    );
  },

  manageEnrollment: (token, id, action) =>
    request(
      `${API_URL}/notification-enrollments/${id}/${action}/`,
      token,
      { method: "POST" }
    ),

  // ==========================================
  // DELIVERY LOGS
  // ==========================================

  getLogs: (token, campaignId, params = {}) => {
    const query = new URLSearchParams(params).toString();

    return request(
      `${API_URL}/device-campaigns/${campaignId}/logs/${query ? `?${query}` : ""}`,
      token
    );
  },

};
