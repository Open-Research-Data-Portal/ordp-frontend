import client from "./client";

/**
 * Fetches a presigned download URL for a dataset's published file.
 * Backend: GET /api/sharing/<dataset_id>/download/
 * Success: { download_url: "https://<minio>/..." }
 * Throws (via axios) on 403 (no access) or 404 (no published file).
 */
export async function getDownloadUrl(datasetId, options = {}) {
  const params = {};
  if (options?.licenseAccepted !== undefined) {
    params.license_accepted = options.licenseAccepted ? "true" : "false";
  }
  const { data } = await client.get(`/sharing/${datasetId}/download/`, { params });
  return data.download_url;
}

export async function getShareClaimPreview(token) {
  const { data } = await client.get(`/sharing/claim-access/${token}/`);
  return data;
}

export async function getDatasetLicenseStatus(datasetId, releaseId = null) {
  const params = releaseId ? { release_id: releaseId } : {};
  const { data } = await client.get(`/sharing/${datasetId}/license/accept/`, { params });
  return data;
}

export async function acceptDatasetLicense(datasetId, payload = {}) {
  const { data } = await client.post(`/sharing/${datasetId}/license/accept/`, payload);
  return data;
}

export async function getDatasetCitation(datasetId, releaseId = null) {
  const params = releaseId ? { release_id: releaseId } : {};
  const { data } = await client.get(`/datasets/${datasetId}/citation/`, { params });
  return data;
}

export async function logCitationExport(datasetId, { releaseId = null, format = "apa" } = {}) {
  const { data } = await client.post(`/datasets/${datasetId}/citation/export/`, {
    release_id: releaseId,
    format,
  });
  return data;
}

export function getCitationDownloadUrl(datasetId, { releaseId = null, format = "bibtex" } = {}) {
  const base = (client.defaults.baseURL || "/api").replace(/\/$/, "");
  const query = new URLSearchParams({ format });
  if (releaseId) query.set("release_id", releaseId);
  return `${base}/datasets/${datasetId}/citation/download/?${query.toString()}`;
}

/**
 * Submits a share/access request for a Restricted dataset.
 * Backend: POST /api/sharing/<dataset_id>/request-share/
 * Body shape (RequestAccessSerializer):
 *   { purpose, purpose_type, justification, requested_duration_days }
 */
export async function requestShareAccess(datasetId, payload) {
  const { data } = await client.post(`/sharing/${datasetId}/request-share/`, payload);
  return data;
}

export async function shareDatasetWith(datasetId, payload) {
  const { data } = await client.post(`/sharing/${datasetId}/share-with/`, payload);
  return data;
}

export async function claimShareAccess(token, payload = {}) {
  const { data } = await client.post(`/sharing/claim-access/${token}/`, payload);
  return data;
}

/**
 * Fetch access request details for owner review.
 * Backend: GET /api/sharing/access-requests/<request_id>/
 */
export async function getAccessRequestDetail(requestId) {
  const { data } = await client.get(`/sharing/access-requests/${requestId}/`);
  return data;
}

export async function decideAccessRequestAsOwner(requestId, payload) {
  const rawDecision = typeof payload === "string"
    ? payload
    : payload?.decision || payload?.vote || payload?.status;
  const decision = rawDecision === "approved" || rawDecision === "approve"
    ? "approve"
    : rawDecision === "rejected" || rawDecision === "reject"
      ? "reject"
      : rawDecision;

  if (decision !== "approve" && decision !== "reject") {
    throw new Error("A valid access decision is required.");
  }

  let body = {};
  if (payload && typeof payload === "object") {
    body = {
      ...payload,
    };
  }
  body.decision = decision;
  delete body.vote;
  delete body.status;

  const { data } = await client.post(`/sharing/access-requests/${requestId}/owner-decision/`, body);
  return data;
}

export async function inviteCoauthor(datasetId, { email, permission = "view" }) {
  const { data } = await client.post(`/sharing/${datasetId}/invite-coauthor/`, {
    email,
    permission,
  });
  return data;
}

export async function getDatasetInvitation(token) {
  const { data } = await client.get(`/sharing/invitations/${token}/`);
  return data;
}

export async function acceptDatasetInvitation(token) {
  const { data } = await client.post(`/sharing/invitations/${token}/`);
  return data;
}

export async function revokeDatasetInvitation(datasetId, invitationId) {
  const { data } = await client.post(`/sharing/${datasetId}/invitations/${invitationId}/revoke/`);
  return data;
}
