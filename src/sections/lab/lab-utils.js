import { useLocales } from 'src/locales';

// ----------------------------------------------------------------------
// Shared helpers for the laboratory screens.

export const ORDER_STATUS = {
  requested: { label: 'Requested', color: 'info' },
  accepted: { label: 'Accepted', color: 'primary' },
  declined: { label: 'Declined', color: 'error' },
  in_progress: { label: 'In progress', color: 'warning' },
  results_ready: { label: 'Results ready', color: 'success' },
  completed: { label: 'Completed', color: 'default' },
  cancelled: { label: 'Cancelled', color: 'error' },
};

export const REPORT_STATUS = {
  draft: { label: 'Draft', color: 'warning' },
  verified: { label: 'Verified', color: 'success' },
  superseded: { label: 'Superseded', color: 'default' },
};

export const DOCUMENT_STATUS = {
  pending_review: { label: 'Pending review', color: 'warning' },
  accepted: { label: 'Accepted', color: 'success' },
  rejected: { label: 'Rejected', color: 'error' },
};

export const FLAG_COLOR = {
  normal: 'success',
  low: 'warning',
  high: 'warning',
  abnormal: 'error',
  critical: 'error',
};

export const EVENT_LABEL = {
  ORDER_CREATED: 'Order created',
  ORDER_CANCELLED: 'Order cancelled',
  ORDER_COMPLETED: 'Results reviewed by the doctor',
  LAB_ACCEPTED: 'Lab accepted the order',
  LAB_DECLINED: 'Lab declined the order',
  DOCUMENT_UPLOADED: 'File uploaded',
  DOCUMENT_REVIEWED: 'File reviewed',
  DOCUMENT_RELEASED: 'File shared with the patient',
  RESULTS_SAVED: 'Results saved as draft',
  REPORT_VERIFIED: 'Results verified',
  REPORT_AMENDED: 'Corrected results verified',
  REPORT_RELEASED: 'Results shared with the patient',
  MESSAGE_ADDED: 'Message',
  NOTIFICATION_ACCEPTED: 'WhatsApp alert accepted by the provider',
  NOTIFICATION_FAILED: 'WhatsApp alert failed',
};

// Pick the name in the current language, falling back to the other one.
export function useLabNames() {
  const { currentLang } = useLocales();
  const isAr = currentLang.value === 'ar';
  const name = (doc) =>
    doc ? (isAr ? doc.name_arabic || doc.name_english : doc.name_english || doc.name_arabic) || '' : '';
  const itemName = (item) =>
    item
      ? (isAr
          ? item.name_arabic_snapshot || item.name_english_snapshot
          : item.name_english_snapshot || item.name_arabic_snapshot) || ''
      : '';
  return { isAr, name, itemName };
}

export const newIdempotencyKey = () =>
  window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const formatValue = (obs) =>
  obs.value_type === 'text' ? obs.value_text : obs.value_number?.toLocaleString('en-US');
