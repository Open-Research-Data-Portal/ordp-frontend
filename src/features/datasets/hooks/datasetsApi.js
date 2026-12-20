import client from "../../../api/client";

const DATASETS_BASE = "/datasets";
const METADATA_BASE = "/metadata";

export async function createDataset(payload) {
  const { data } = await client.post(`${DATASETS_BASE}/`, payload);
  return data;
}

// Step 1: create the dataset + start an upload session
export async function initUpload(detailsPayload) {
  const { data } = await client.post(`${DATASETS_BASE}/upload/init/`, detailsPayload);
  return data; // expect { dataset_id, upload_session_id }
}

// Step 2: metadata reference data + attach
export async function listCategories() {
  const { data } = await client.get(`${METADATA_BASE}/categories/`);
  return data;
}

export async function getCategorySuggestions(query) {
  if (!query || !query.trim()) return [];
  try {
    const { data } = await client.get(`${METADATA_BASE}/categories/suggestions/`, {
      params: { q: query.trim() },
    });
    return Array.isArray(data) ? data : data?.results || [];
  } catch (err) {
    console.warn("Category suggestions API error:", err);
    return [];
  }
}

export async function listInterestCategories() {
  const { data } = await client.get(`${METADATA_BASE}/categories/interests/`);
  return Array.isArray(data) ? data : data?.results || [];
}

export async function getPendingCategories() {
  const { data } = await client.get("/admin-panel/categories/pending/");
  return Array.isArray(data) ? data : data?.results || [];
}

export async function searchApprovedCategories(search = "") {
  const { data } = await client.get("/admin-panel/categories/approved/", {
    params: search ? { search } : {},
  });
  return Array.isArray(data) ? data : data?.results || [];
}

export async function decideCategorySuggestion(categoryId, payload) {
  const { data } = await client.post(`/admin-panel/categories/${categoryId}/decide/`, payload);
  return data;
}

/**
 * Submit a user-proposed category name to the admin for review.
 * Tries the working interest proposal endpoint (/accounts/profile/interests/other/),
 * metadata category endpoints, and admin-panel endpoints.
 */
export async function proposeCategoryRequest(name, description = "") {
  const candidates = [
    { url: "/accounts/profile/interests/other/", body: { name } },
    { url: `${METADATA_BASE}/categories/`, body: { name, description } },
    { url: "/admin-panel/categories/pending/", body: { name, description } },
    { url: "/admin-panel/categories/create/", body: { name, description } },
    { url: `${METADATA_BASE}/categories/proposals/`, body: { name, description } },
    { url: `${METADATA_BASE}/categories/propose/`, body: { name, description } },
  ];
  let lastErr = null;
  for (const { url, body } of candidates) {
    try {
      const { data } = await client.post(url, body);
      return data;
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status;
      if (status === 404 || status === 405) continue;
      // If 400 or other validation error, propagate it
      if (status && status !== 500) throw err;
      continue;
    }
  }
  throw lastErr;
}

export async function createAdminCategory(payload) {
  const candidates = [
    { url: "/admin-panel/categories/create/", data: payload },
    { url: "/admin-panel/categories/", data: payload },
    { url: `${METADATA_BASE}/categories/`, data: { ...payload, status: "approved" } },
  ];
  let lastErr = null;
  for (const { url, data: body } of candidates) {
    try {
      const { data } = await client.post(url, body);
      return data;
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status;
      if (status === 404 || status === 405) continue;
      throw err;
    }
  }
  throw lastErr;
}

export async function listSubjects() {
  const { data } = await client.get(`${METADATA_BASE}/subjects/`);
  return Array.isArray(data) ? data : (data?.results || data?.subjects || []);
}

export async function listLanguages() {
  const { data } = await client.get(`${METADATA_BASE}/languages/`);
  return Array.isArray(data) ? data : (data?.results || data?.languages || []);
}

export async function searchUsers(query) {
  const { data } = await client.get("/accounts/search-users/", {
    params: { q: query },
  });
  return Array.isArray(data) ? data : (data?.results || []);
}

export async function attachMetadata(datasetId, metadataPayload) {
  const { data } = await client.post(`${METADATA_BASE}/${datasetId}/attach/`, metadataPayload);
  return data;
}

export async function setDatasetLanguages(datasetId, payload) {
  const { data } = await client.post(`${METADATA_BASE}/${datasetId}/languages/`, payload);
  return data;
}

// Step 2b: optional thumbnail upload (after dataset is created).
export async function uploadThumbnail(datasetId, file) {
  const formData = new FormData();
  formData.append("thumbnail", file);
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/thumbnail/`, formData);
  return data;
}

// Step 3: chunked upload.
// Backend contract (apps/datasets/views.py -> upload_chunk):
//   request.FILES["chunk"] and request.data["chunk_index"] are required.
// NB: do NOT set the Content-Type manually — axios must compute the boundary.
export async function uploadChunk(uploadSessionId, chunkIndex, fileBlob, chunkChecksum, fileMeta = {}) {
  const formData = new FormData();
  formData.append("chunk_index", chunkIndex);
  formData.append("chunk", fileBlob);
  formData.append("chunk_checksum", chunkChecksum);
  if (fileMeta.filename) formData.append("filename", fileMeta.filename);
  if (fileMeta.fileSize != null) formData.append("file_size", String(fileMeta.fileSize));
  if (fileMeta.fileChecksum) formData.append("file_checksum", fileMeta.fileChecksum);
  const { data } = await client.post(
    `${DATASETS_BASE}/upload/chunk/${uploadSessionId}/`,
    formData
  );
  return data;
}

export async function prepareUpload(uploadSessionId, payload) {
  const { data } = await client.post(`${DATASETS_BASE}/upload/prepare/${uploadSessionId}/`, payload);
  return data;
}

// Step 3b: assemble chunks + push to storage.
// Backend contract (views.py -> complete_upload / finalize_upload) needs
// dataset_id, filename, file_type; optionally is_structured/column_count/feature_names/item_count.
export async function completeUpload(
  uploadSessionId,
  {
    datasetId,
    filename,
    fileType,
    isStructured = true,
    columnCount,
    featureNames,
    itemCount,
    fileSize,
    fileChecksum,
  }
) {
  const payload = {
    dataset_id: datasetId,
    filename,
    file_type: fileType,
    is_structured: isStructured,
  };
  if (columnCount !== undefined && columnCount !== null && columnCount !== "") {
    payload.column_count = Number(columnCount);
  }
  if (featureNames !== undefined && featureNames !== null) {
    payload.feature_names = featureNames;
  }
  if (itemCount !== undefined && itemCount !== null && itemCount !== "") {
    payload.item_count = Number(itemCount);
  }
  payload.file_size = fileSize;
  payload.file_checksum = fileChecksum;
  const { data } = await client.post(
    `${DATASETS_BASE}/upload/complete/${uploadSessionId}/`,
    payload
  );
  return data;
}

// Step 4: accept T&Cs + submit for review.
// Backend contract (views.py -> accept_terms_and_submit) requires
// { "terms_accepted": true } in the JSON body.
export async function submitDataset(datasetId, termsAccepted) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/submit/`, {
    terms_accepted: Boolean(termsAccepted),
  });
  return data;
}

export async function getMyDatasets(params = {}) {
  const { data } = await client.get(`${DATASETS_BASE}/mine/`, { params });
  return data;
}

export async function getDatasetDetail(datasetId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/`);
  return data;
}
export const getDatasetById = getDatasetDetail;

export async function getDatasetReviewers(datasetId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/reviewers/`);
  return data;
}

export async function updateDataset(datasetId, payload) {
  const { data } = await client.patch(`${DATASETS_BASE}/${datasetId}/update/`, payload);
  return data;
}

export async function deleteDataset(datasetId) {
  const { data } = await client.delete(`${DATASETS_BASE}/${datasetId}/delete/`);
  return data;
}

export async function getDashboardStats() {
  const { data } = await client.get(`${DATASETS_BASE}/dashboard/stats/`);
  return data;
}

export async function getDashboardRecentActivity() {
  const { data } = await client.get(`${DATASETS_BASE}/dashboard/recent-activity/`);
  return data;
}

export async function getDashboardFeed() {
  const { data } = await client.get(`${DATASETS_BASE}/dashboard/feed/`);
  return data;
}

export async function getDashboardMyContributions() {
  const { data } = await client.get(`${DATASETS_BASE}/dashboard/my-contributions/`);
  return data;
}

export async function getDatasetVersions(datasetId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/versions/`);
  return data;
}

export async function getAdminPendingReviews() {
  return [];
}

export async function getAdminUploadRequests() {
  const { data } = await client.get(`${DATASETS_BASE}/admin/upload-requests/`);
  return data;
}

export async function getReviewerQueue() {
  const { data } = await client.get("/admin-panel/queue/");
  return data;
}

export async function getMyReviews() {
  const { data } = await client.get("/admin-panel/my-reviews/");
  return data;
}

export async function decideDataset(datasetId, decision, reason) {
  const normDecision = String(decision || "approved").toLowerCase();
  const altDecision = normDecision === "approved" ? "approve" : normDecision === "rejected" ? "reject" : normDecision;

  // If this is a local mock dataset (e.g. ds-mock-01), handle gracefully in demo mode
  if (String(datasetId).startsWith("mock") || String(datasetId).startsWith("ds-mock")) {
    return { status: "success", decision: normDecision, message: "Mock dataset decision recorded." };
  }

  const candidateUrls = [
    `/admin-panel/${datasetId}/decide/`,
    `/admin-panel/datasets/${datasetId}/decide/`,
    `/admin-panel/queue/${datasetId}/decide/`,
    `/datasets/${datasetId}/decide/`,
    ...(normDecision === "approved" ? [`/datasets/${datasetId}/approve/`, `/admin-panel/datasets/${datasetId}/approve/`] : []),
    ...(normDecision === "rejected" ? [`/datasets/${datasetId}/reject/`, `/admin-panel/datasets/${datasetId}/reject/`] : []),
  ];

  let lastErr = null;
  for (const url of candidateUrls) {
    try {
      const payload = { decision: normDecision };
      if (reason) payload.reason = reason;
      const { data } = await client.post(url, payload);
      return data;
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status;
      // If 400 Bad Request, also try alternative decision keyword (e.g. "approve" vs "approved")
      if (status === 400 && altDecision !== normDecision) {
        try {
          const altPayload = { decision: altDecision };
          if (reason) altPayload.reason = reason;
          const { data } = await client.post(url, altPayload);
          return data;
        } catch (altErr) {
          lastErr = altErr;
        }
      }
      // If it's not a 404 or 405, the endpoint exists on the backend and returned a specific error
      if (status && status !== 404 && status !== 405) {
        throw lastErr;
      }
    }
  }
  throw lastErr;
}

export async function moderateDataset(datasetId, payload) {
  const body = {
    decision: payload.decision,
    reason: payload.reason || payload.comment || "",
  };
  const { data } = await client.post(`/admin-panel/${datasetId}/decide/`, body);
  return data;
}

export async function getContentUpdateQueue() {
  const { data } = await client.get("/admin-panel/content-updates/queue/");
  return data;
}

export async function getRevisionRequestsQueue() {
  const { data } = await client.get("/admin-panel/revision-requests/queue/");
  return data;
}

export async function getAccessRequestsQueue() {
  const { data } = await client.get("/sharing/access-requests/queue/");
  return data;
}

export async function getReviewerGuidelines() {
  const { data } = await client.get("/admin-panel/dashboard/reviewer/guidelines/");
  return data;
}

export async function voteContentUpdate(updateId, payload) {
  const { data } = await client.post(`/admin-panel/content-updates/${updateId}/vote/`, payload);
  return data;
}

export async function getContentUpdateComparison(updateId) {
  const { data } = await client.get(`${DATASETS_BASE}/content-updates/${updateId}/comparison/`);
  return data;
}

export async function voteRevisionRequest(requestId, payload) {
  const { data } = await client.post(`/admin-panel/revision-requests/${requestId}/vote/`, payload);
  return data;
}

export async function requestRevisionPermission(datasetId, payload) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/request-revision-permission/`, payload);
  return data;
}

export async function decideRevisionRequestAsOwner(requestId, decision) {
  const { data } = await client.post(`${DATASETS_BASE}/revision-requests/${requestId}/decide/`, {
    decision,
  });
  return data;
}

export async function proposeRevision(datasetId, payload) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/propose-revision/`, payload);
  return data;
}

export async function voteAccessRequest(requestId, payload) {
  const { data } = await client.post(`/sharing/access-requests/${requestId}/vote/`, payload);
  return data;
}

export async function initExistingDraftUpload(datasetId) {
  const { data } = await client.post(`/datasets/${datasetId}/upload/init/`);
  return data;
}

export async function getReviewerOverview() {
  const { data } = await client.get("/admin-panel/dashboard/reviewer/overview/");
  return data;
}

export async function getReviewerMetrics() {
  const { data } = await client.get("/admin-panel/dashboard/reviewer/metrics/");
  return data;
}

export async function getAdminCards() {
  const { data } = await client.get("/admin-panel/dashboard/admin/cards/");
  return data;
}

export async function getAdminAuditLog() {
  const { data } = await client.get("/admin-panel/dashboard/admin/audit-log/");
  return data;
}

export async function getAdminAuditPeakHours(params) {
  const { data } = await client.get("/admin-panel/dashboard/admin/audit-log/peak-hours/", { params });
  return data;
}

export async function getAdminAuditMostAccessedDatasets(params) {
  const { data } = await client.get("/admin-panel/dashboard/admin/audit-log/most-accessed-datasets/", { params });
  return data;
}

export async function getAdminAuditFlagged(params) {
  const { data } = await client.get("/admin-panel/dashboard/admin/audit-log/flagged/", { params });
  return data;
}

export async function getAdminGraphs() {
  const { data } = await client.get("/admin-panel/dashboard/admin/graphs/");
  return data;
}
export async function exportAdminAuditLog(format = "csv") {
  const { data } = await client.get(`/admin-panel/dashboard/admin/audit-log/export/?export_format=${format}`, {
    responseType: "blob",
  });
  return data;
}


export async function getAdminDeletionQueue() {
  const { data } = await client.get("/admin-panel/deletion-requests/queue/");
  return data;
}

export async function getAdminUsers() {
  const { data } = await client.get("/admin-panel/users/");
  return data;
}

export async function createAdminUser(payload) {
  const { data } = await client.post("/admin-panel/users/create/", payload);
  return data;
}

export async function updateAdminUserRole(userId, role) {
  const roles = [role];
  try {
    const { data } = await client.patch(`/admin-panel/users/${userId}/`, { role, roles });
    return data;
  } catch {
    try {
      const { data } = await client.post(`/admin-panel/users/${userId}/roles/`, { role, roles });
      return data;
    } catch {
      const { data } = await client.put(`/admin-panel/users/${userId}/`, { role, roles });
      return data;
    }
  }
}

export async function grantAdminUserRole(userId, role) {
  const { data } = await client.post(`/admin-panel/users/${userId}/grant-role/`, { role });
  return data;
}

export async function revokeAdminUserRole(userId, role) {
  const { data } = await client.post(`/admin-panel/users/${userId}/revoke-role/`, { role });
  return data;
}

export async function setAdminUserPrimaryRole(userId, role) {
  const { data } = await client.post(`/admin-panel/users/${userId}/set-primary-role/`, { role });
  return data;
}

export async function toggleAdminUserActive(userId, isActive) {
  const payload = { is_active: Boolean(isActive), status: isActive ? "active" : "inactive" };
  const candidateEndpoints = isActive
    ? [
        () => client.post(`/admin-panel/users/${userId}/activate/`, payload),
        () => client.post(`/admin-panel/users/${userId}/reactivate/`, payload),
        () => client.patch(`/admin-panel/users/${userId}/`, payload),
        () => client.post(`/admin-panel/users/${userId}/toggle-active/`, payload),
        () => client.patch(`/admin-panel/users/${userId}/status/`, payload),
        () => client.put(`/admin-panel/users/${userId}/`, payload),
      ]
    : [
        () => client.post(`/admin-panel/users/${userId}/deactivate/`, payload),
        () => client.patch(`/admin-panel/users/${userId}/`, payload),
        () => client.post(`/admin-panel/users/${userId}/toggle-active/`, payload),
        () => client.put(`/admin-panel/users/${userId}/`, payload),
      ];

  let lastErr = null;
  for (const call of candidateEndpoints) {
    try {
      const { data } = await call();
      return data;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export async function deleteAdminUser(userId) {
  try {
    const { data } = await client.delete(`/admin-panel/users/${userId}/`);
    return data;
  } catch (err) {
    if (err?.response?.status === 404 || err?.response?.status === 405) {
      const { data } = await client.post(`/admin-panel/users/${userId}/deactivate/`);
      return data;
    }
    throw err;
  }
}

export async function getInactiveUsers(params = {}) {
  const { data } = await client.get("/admin-panel/users/inactive/", { params });
  return data;
}

export async function permanentlyDeleteInactiveUser(userId) {
  const { data } = await client.delete(`/admin-panel/users/${userId}/delete-inactive/`);
  return data;
}

export async function getDraftExpirationPreview(params = {}) {
  const { data } = await client.get("/admin-panel/draft-expiration/", { params });
  return data;
}

export async function runDraftExpiration(payload = {}) {
  const { data } = await client.post("/admin-panel/draft-expiration/", payload);
  return data;
}

export async function runAdminSuccession(payload) {
  const { data } = await client.post("/admin-panel/admin-succession/", payload);
  return data;
}

export async function getAdminQueue() {
  const { data } = await client.get("/admin-panel/queue/");
  return data;
}

export async function getDiscoverFeed() {
  const { data } = await client.get("/search/discover/");
  return data;
}

export async function getBookmarks() {
  const { data } = await client.get(`${DATASETS_BASE}/bookmarks/`);
  return data;
}

export async function getMyBookmarks() {
  const { data } = await client.get(`${DATASETS_BASE}/bookmarks/`);
  return data;
}

export async function getMySuggestions() {
  const { data } = await client.get("/accounts/my-suggestions/");
  return data;
}

export async function addContributor(datasetId, payload) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/contributors/`, payload);
  return data;
}

export async function listContributors(datasetId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/contributors/`);
  return data;
}

export async function getDownloadUrl(datasetId) {
  const { data } = await client.get(`/sharing/${datasetId}/download/`);
  return data?.download_url;
}

export async function suggestThumbnail(datasetId, payload) {
  if (payload instanceof FormData) {
    const { data } = await client.post(`/admin-panel/datasets/${datasetId}/thumbnail-suggestion/`, payload);
    return data;
  }
  const { data } = await client.post(`/admin-panel/datasets/${datasetId}/thumbnail-suggestion/`, payload);
  return data;
}

export async function getFallbackThumbnails(datasetId) {
  try {
    const { data } = await client.get(`/admin-panel/datasets/${datasetId}/fallback-thumbnails/`);
    return data;
  } catch {
    return [];
  }
}

export async function requestDatasetDeletion(datasetId, reason) {
  try {
    const { data } = await client.post(`/admin-panel/datasets/${datasetId}/request-deletion/`, { reason });
    return data;
  } catch (err) {
    if (err?.response?.status === 404) {
      try {
        const { data } = await client.post(`/admin-panel/datasets/${datasetId}/deletion-request/`, { reason });
        return data;
      } catch (err2) {
        if (err2?.response?.status === 404) {
          const { data } = await client.post(`/admin-panel/deletion-requests/`, { dataset_id: datasetId, reason });
          return data;
        }
        throw err2;
      }
    }
    throw err;
  }
}

/**
 * Admin executes a fully-approved deletion request (hard delete).
 * @param {string} requestId
 * @returns {Promise<{status: string, deleted_dataset_title?: string}>}
 */
export async function executeDatasetDeletion(requestId) {
  const { data } = await client.post(`/admin-panel/deletion-requests/${requestId}/execute/`);
  return data;
}

// ── Dataset Archiving & Unarchiving API ──────────────────────────────────────────

/**
 * Owner submits an archival request for a published dataset.
 * @param {string} datasetId
 * @param {{ reasonCategory: string, reason: string }} payload
 */
export async function requestDatasetArchive(datasetId, { reasonCategory, reason }) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/archive/`, {
    reason_category: reasonCategory,
    reason,
  });
  return data;
}

/**
 * User submits an unarchive / restoration request for an archived dataset.
 * @param {string} datasetId
 * @param {{ intendedUse: string, reason: string }} payload
 */
export async function requestDatasetUnarchive(datasetId, { intendedUse, reason }) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/unarchive/`, {
    intended_use: intendedUse,
    reason,
  });
  return data;
}

/**
 * Fetch all archived datasets accessible for public/user browsing.
 */
export async function getArchivedDatasets() {
  const candidateUrls = [
    `/datasets/archived/`,
    `/admin-panel/datasets/archived/`,
  ];
  let lastErr;
  for (const url of candidateUrls) {
    try {
      const { data } = await client.get(url);
      return data;
    } catch (err) {
      lastErr = err;
      if (err?.response?.status && err.response.status !== 404) {
        throw err;
      }
    }
  }
  throw lastErr;
}

/**
 * Reviewer/Admin fetches queue of pending dataset archival requests.
 */
export async function getArchiveRequestsQueue() {
  const { data } = await client.get(`/admin-panel/archive-requests/queue/`);
  return data;
}

/**
 * Reviewer/Admin votes on a pending archive request ("approve" or "reject").
 * @param {string} requestId
 * @param {"approve"|"reject"} vote
 */
export async function voteArchiveRequest(requestId, vote) {
  const candidateUrls = [
    `/admin-panel/archive-requests/${requestId}/vote/`,
    `/admin-panel/datasets/${requestId}/archive-vote/`,
    `/datasets/archive-requests/${requestId}/vote/`,
    `/datasets/${requestId}/archive-vote/`,
  ];
  let lastErr;
  for (const url of candidateUrls) {
    try {
      const { data } = await client.post(url, { vote });
      return data;
    } catch (err) {
      lastErr = err;
      if (err?.response?.status && err.response.status !== 404) {
        throw err;
      }
    }
  }
  throw lastErr;
}

export const voteOnArchiveRequest = voteArchiveRequest;

/**
 * Admin fetches queue of pending dataset unarchiving/restoration requests.
 */
export async function getUnarchiveRequestsQueue() {
  const { data } = await client.get(`/admin-panel/unarchive-requests/queue/`);
  return data;
}

export const getAdminUnarchiveRequestQueue = getUnarchiveRequestsQueue;

/**
 * Admin decides on a pending unarchive request ("approve" or "reject").
 * @param {string} requestId
 * @param {"approve"|"reject"} decision
 */
export async function decideUnarchiveRequest(requestId, decision) {
  const { data } = await client.post(`/admin-panel/unarchive-requests/${requestId}/decide/`, { decision });
  return data;
}

/**
 * Admin directly restores an archived dataset without committee vote.
 * @param {string} datasetId
 */
export async function adminRestoreDataset(datasetId) {
  const { data } = await client.post(`/admin-panel/datasets/${datasetId}/restore/`);
  return data;
}

/**
 * Fetch archive/unarchive lifecycle events for a dataset.
 * @param {string} datasetId
 */
export async function getDatasetArchiveHistory(datasetId) {
  const { data } = await client.get(`/admin-panel/datasets/${datasetId}/archive-history/`);
  return data;
}

/**
 * Admin fetches list of archived datasets across the platform.
 */
export async function getAdminArchivedDatasets() {
  const { data } = await client.get(`/admin-panel/datasets/archived/`);
  return data;
}


/**
 * Fetch all datasets.
 */
export async function getDatasets(params) {
  const { data } = await client.get(`${DATASETS_BASE}/`, { params });
  return data;
}

// -----------------------------------------------------------------------------
// V2 Release, Proposal & Persistent Identifier (PID) API
// -----------------------------------------------------------------------------

/**
 * Fetch release history for a dataset.
 */
export async function getDatasetReleases(datasetId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/releases/`);
  return data;
}

/**
 * Fetch details of a specific immutable release.
 */
export async function getReleaseDetail(datasetId, releaseId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/releases/${releaseId}/`);
  return data;
}

/**
 * Get direct verified download URL for a release file.
 */
export function getReleaseFileDownloadUrl(datasetId, releaseId, logicalFileId) {
  return `/api/datasets/${datasetId}/releases/${releaseId}/files/${logicalFileId}/download/`;
}

/**
 * Fetch all proposals for a dataset.
 */
export async function getDatasetProposals(datasetId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/proposals/`);
  return data;
}

/**
 * Fetch a single proposal detail with votes and activity.
 */
export async function getProposalDetail(proposalId) {
  const { data } = await client.get(`${DATASETS_BASE}/proposals/${proposalId}/`);
  return data;
}

/**
 * Create a new draft dataset proposal.
 */
export async function createDatasetProposal(datasetId, payload) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/proposals/`, payload);
  return data;
}

/**
 * Edit a draft proposal.
 */
export async function editDatasetProposal(proposalId, payload) {
  const { data } = await client.patch(`${DATASETS_BASE}/proposals/${proposalId}/edit/`, payload);
  return data;
}

/**
 * Submit a draft proposal for review (or auto-publish if formatting patch).
 */
export async function submitDatasetProposal(proposalId) {
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/submit/`);
  return data;
}

/**
 * Cancel a draft proposal.
 */
export async function cancelDatasetProposal(proposalId, reason = "") {
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/cancel/`, { reason });
  return data;
}

/**
 * Reviewer requests changes on a pending proposal.
 */
export async function requestProposalChanges(proposalId, reason) {
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/request-changes/`, { reason });
  return data;
}

/**
 * Submitter resubmits a proposal after revising requested changes.
 */
export async function resubmitProposal(proposalId) {
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/revise/`);
  return data;
}

/**
 * Revise a changes_requested proposal: PATCH + resubmit in one step.
 * Sends updated metadata to /revise/ endpoint which re-opens the proposal for review.
 */
export async function reviseRequestedProposal(proposalId, payload) {
  // First edit the proposal content, then trigger the revise (resubmit) action
  await client.patch(`${DATASETS_BASE}/proposals/${proposalId}/edit/`, payload);
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/revise/`);
  return data;
}

/**
 * Reviewer casts vote on a proposal (approve / reject).
 */
export async function voteOnProposal(proposalId, { vote, reason = "" }) {
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/vote/`, { vote, reason });
  return data;
}

/**
 * Reviewer or Admin publishes an approved proposal as a new release.
 */
export async function publishProposal(proposalId, payload = {}) {
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/publish/`, payload);
  return data;
}

/**
 * Rebase a stale proposal onto the current published release.
 */
export async function rebaseStaleProposal(proposalId) {
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/rebase/`);
  return data;
}

/**
 * Initialize chunked upload session for a proposal file.
 */
export async function initProposalUpload(datasetId, proposalId) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/proposals/${proposalId}/upload/init/`);
  return data;
}

/**
 * Complete proposal file upload and attach to proposal.
 */
export async function completeProposalUpload(datasetId, proposalId, uploadSessionId, payload) {
  const { data } = await client.post(
    `${DATASETS_BASE}/${datasetId}/proposals/${proposalId}/upload/complete/${uploadSessionId}/`,
    payload
  );
  return data;
}

/**
 * Remove a file from a draft proposal.
 */
export async function removeProposalFile(datasetId, proposalId, logicalFileId) {
  const { data } = await client.delete(
    `${DATASETS_BASE}/${datasetId}/proposals/${proposalId}/files/${logicalFileId}/remove/`
  );
  return data;
}

/**
 * Reviewer queue of V2 proposals.
 */
export async function getProposalQueue(params = {}) {
  const { data } = await client.get("/admin-panel/proposals/queue/", { params });
  return data;
}

/**
 * Get identifiers for a dataset or release.
 */
export async function getDatasetIdentifiers(datasetId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/identifiers/`);
  return data;
}

export async function getReleaseIdentifiers(datasetId, releaseId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/releases/${releaseId}/identifiers/`);
  return data;
}

/**
 * Fetch comparison diff for a revision proposal (metadata diff and file diff).
 */
export async function getProposalComparison(proposalId) {
  const { data } = await client.get(`${DATASETS_BASE}/proposals/${proposalId}/comparison/`);
  return data;
}

/**
 * Compare two immutable dataset releases (metadata diff and file diff).
 */
export async function compareReleases(datasetId, baseReleaseId, targetReleaseId) {
  const { data } = await client.get(`${DATASETS_BASE}/${datasetId}/releases/compare/`, {
    params: { base: baseReleaseId, target: targetReleaseId },
  });
  return data;
}

/**
 * Withdraw a published release (owner, admin, or assigned reviewer).
 */
export async function withdrawRelease(datasetId, releaseId, reason) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/releases/${releaseId}/withdraw/`, {
    reason,
  });
  return data;
}

/**
 * Resolve an ORDP persistent identifier (PID).
 */
export async function resolvePid(pid) {
  const { data } = await client.get(`${DATASETS_BASE}/id/${encodeURIComponent(pid)}/`);
  return data;
}

/**
 * Fetch DataCite XML metadata for an identifier.
 */
export async function getPidDataCiteMetadata(datasetId, identifierId) {
  const { data } = await client.get(
    `${DATASETS_BASE}/${datasetId}/identifiers/${identifierId}/datacite-metadata/`
  );
  return data;
}

/**
 * Administrator or Lead Reviewer resolves a tied proposal vote.
 */
export async function resolveProposalTie(proposalId, { decision, reason }) {
  const { data } = await client.post(`${DATASETS_BASE}/proposals/${proposalId}/resolve-tie/`, { decision, reason });
  return data;
}

/**
 * Change dataset visibility (Public, Private, Restricted) with audit reason.
 */
export async function changeDatasetVisibility(datasetId, { visibility, reason }) {
  const { data } = await client.post(`${DATASETS_BASE}/${datasetId}/visibility/`, {
    visibility,
    reason,
  });
  return data;
}





