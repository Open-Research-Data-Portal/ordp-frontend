import client from "../../../api/client";

const DATASETS_BASE = "/datasets";
const METADATA_BASE = "/metadata";

export async function listMyDatasets() {
  const { data } = await client.get(`${DATASETS_BASE}/mine/`);
  return data;
}

export async function listCategories() {
  const { data } = await client.get(`${METADATA_BASE}/categories/`);
  return data;
}

export async function listSubjects() {
  const { data } = await client.get(`${METADATA_BASE}/subjects/`);
  return Array.isArray(data) ? data : (data?.results || data?.subjects || []);
}

export async function listKeywords() {
  const { data } = await client.get(`${METADATA_BASE}/keywords/`);
  return data;
}

export async function saveMetadata(datasetId, payload) {
  const { data } = await client.post(
    `${METADATA_BASE}/${datasetId}/attach/`,
    payload,
  );
  return data;
}

export async function softDeleteDataset(datasetId) {
  const { data } = await client.delete(`${DATASETS_BASE}/${datasetId}/delete/`);
  return data;
}

export async function hardDeleteDataset(datasetId, confirm = true) {
  const { data } = await client.post(
    `${DATASETS_BASE}/${datasetId}/hard-delete/`,
    {
      confirm,
    },
  );
  return data;
}

export function getFileClass(fileOrFilename) {
  const name = typeof fileOrFilename === "string" ? fileOrFilename : fileOrFilename?.name || "";
  const ext = (name.split(".").pop() || "").toLowerCase();
  const classA = new Set(["csv", "tsv", "json", "jsonl", "xlsx", "xls", "parquet"]);
  const classB1 = new Set(["pdf", "docx", "doc", "txt", "text", "md", "markdown", "readme"]);

  if (classA.has(ext)) return "A";
  if (classB1.has(ext)) return "B1";
  return "OTHER";
}

export async function startMetadataSuggestions(targetId, objectId = null) {
  const payload = objectId ? { object_id: objectId } : {};
  const { data } = await client.post(`${DATASETS_BASE}/${targetId}/metadata-suggestions/`, payload);
  return data;
}

export async function getMetadataSuggestions(targetId) {
  const { data } = await client.get(`${DATASETS_BASE}/${targetId}/metadata-suggestions/`);
  return data;
}

export async function decideMetadataSuggestion(targetId, fieldName, action = "accept", value = null) {
  const payload = { action };
  if (value !== null && value !== undefined) {
    payload.value = value;
  }
  const { data } = await client.patch(
    `${DATASETS_BASE}/${targetId}/metadata-suggestions/${fieldName}/`,
    payload
  );
  return data;
}

