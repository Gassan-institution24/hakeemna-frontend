import useSWR, { mutate } from 'swr';
import { useMemo, useCallback } from 'react';

import axiosInstance, { fetcher, endpoints } from 'src/utils/axios';

// ----------------------------------------------------------------------
// Laboratory module (doctor / lab partner / patient / admins). Backend: /api/lab/*

const E = endpoints.lab;

function useLabSWR(url) {
  const { data, isLoading, error, isValidating } = useSWR(url, fetcher);
  const refetch = useCallback(() => mutate(url), [url]);
  return useMemo(
    () => ({ data, isLoading, error, isValidating, refetch }),
    [data, isLoading, error, isValidating, refetch]
  );
}

const qs = (params) => {
  const clean = Object.fromEntries(
    Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const s = new URLSearchParams(clean).toString();
  return s ? `?${s}` : '';
};

// ---- reads ----
export const useLabOrder = (id) => useLabSWR(id ? E.order(id) : null);
export const useLabTimeline = (id) => useLabSWR(id ? E.timeline(id) : null);
export const useLabMessages = (id, thread) =>
  useLabSWR(id ? `${E.messages(id)}${qs({ thread })}` : null);
export const useClinicLabOrders = (params) =>
  useLabSWR(params === null ? null : `${E.orders}${qs(params)}`);
export const usePortalLabOrders = (params) => useLabSWR(`${E.portalOrders}${qs(params)}`);
export const useMyLabOrders = () => useLabSWR(E.myOrders);
export const usePatientLabResults = (uspId) => useLabSWR(uspId ? E.patientResults(uspId) : null);
// Pass null to skip fetching (e.g. while the order dialog is closed or on another tab).
export const useLabCatalog = (params) => useLabSWR(params ? `${E.catalog}${qs(params)}` : null);
export const useLabCatalogGroups = () => useLabSWR(E.catalogGroups);
export const useLabTestFavorites = () => useLabSWR(E.testFavorites);
export const useLabMostUsed = () => useLabSWR(E.mostUsed);
export const useOrderableLabs = () => useLabSWR(E.labs);
export const useClinicLabs = () => useLabSWR(E.clinicLabs);
export const useLabPartners = (params) => useLabSWR(`${E.partners}${qs(params)}`);
export const useLabPartner = (id) => useLabSWR(id ? E.partner(id) : null);
export const useLabPartnerUsers = (id) => useLabSWR(id ? E.partnerUsers(id) : null);

// ---- writes ----
export const labApi = {
  createOrder: (body, idempotencyKey) =>
    axiosInstance.post(E.orders, body, { headers: { 'Idempotency-Key': idempotencyKey } }),
  cancelOrder: (id, reason) => axiosInstance.post(E.cancel(id), { reason }),
  completeOrder: (id) => axiosInstance.post(E.complete(id)),
  decide: (id, decision, reason) => axiosInstance.post(E.decision(id), { decision, reason }),
  saveDraft: (id, body) => axiosInstance.post(E.reports(id), body),
  verifyReport: (reportId) => axiosInstance.post(E.verify(reportId)),
  amendReport: (reportId, reason) => axiosInstance.post(E.amend(reportId), { reason }),
  releaseReport: (reportId) => axiosInstance.post(E.releaseReport(reportId)),
  postMessage: (id, thread, body) => axiosInstance.post(E.messages(id), { thread, body }),
  uploadDocument: (id, file, { item, sourceNote } = {}, onUploadProgress) => {
    const form = new FormData();
    form.append('file', file);
    if (item) form.append('item', item);
    if (sourceNote) form.append('source_note', sourceNote);
    return axiosInstance.post(E.documents(id), form, { onUploadProgress });
  },
  reviewDocument: (docId, decision, reason) =>
    axiosInstance.post(E.reviewDocument(docId), { decision, reason }),
  releaseDocument: (docId) => axiosInstance.post(E.releaseDocument(docId)),
  // Files are private: fetched with the login token, then opened from memory.
  openDocument: async (docId) => {
    const res = await axiosInstance.get(E.download(docId), { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
  },
  favoriteTest: (analysisId, on) =>
    on
      ? axiosInstance.put(E.testFavorite(analysisId))
      : axiosInstance.delete(E.testFavorite(analysisId)),
  favoriteLab: (labId, on) =>
    on ? axiosInstance.put(E.labFavorite(labId)) : axiosInstance.delete(E.labFavorite(labId)),
  enableClinicLab: (labId, channels) => axiosInstance.put(E.clinicLab(labId), { channels }),
  revokeClinicLab: (labId) => axiosInstance.delete(E.clinicLab(labId)),
  createPartner: (body) => axiosInstance.post(E.partners, body),
  updatePartner: (id, body) => axiosInstance.patch(E.partner(id), body),
  createPartnerUser: (id, body) => axiosInstance.post(E.partnerUsers(id), body),
  updatePartnerUser: (id, userId, body) => axiosInstance.patch(E.partnerUser(id, userId), body),
};

// A readable message from an API error (src/utils/axios rejects with the response body).
export const labErrorMessage = (error, isArabic) => {
  if (!error) return '';
  if (typeof error === 'string') return error;
  return (isArabic && error.arabic_message) || error.message || 'Something went wrong';
};
