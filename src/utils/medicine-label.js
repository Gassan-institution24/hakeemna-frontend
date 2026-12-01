// How a medicine is shown wherever a doctor prescribes it (entrance → prescription, patient
// profile): trade name plus concentration, dosage form, unit and package.
//
// Fallbacks for data imported before the newer fields existed or from files without them:
// concentration → Concentration_source, else `concentration`; package → pakage_for_unit, else
// `Package` (the medicines file fills Package).

export const MEDICINE_LABEL_SELECT =
  'trade_name concentration Concentration_source Rational_Dosage_Form Rational_Unit pakage_for_unit Package';

const clean = (v) => (v === undefined || v === null ? '' : String(v).trim());

// The detail columns shown next to the trade name, in order. `label` is a translation key.
export const MEDICINE_DETAILS = [
  {
    key: 'concentration',
    label: 'concentration',
    get: (m) => clean(m?.Concentration_source) || clean(m?.concentration),
  },
  { key: 'dosage_form', label: 'dosage form', get: (m) => clean(m?.Rational_Dosage_Form) },
  { key: 'unit', label: 'unit', get: (m) => clean(m?.Rational_Unit) },
  {
    key: 'package',
    label: 'package',
    get: (m) => clean(m?.pakage_for_unit) || clean(m?.Package),
  },
];

// One line: "Concor 10mg tab · 10 mg · TAB · TAB · 30" — empty parts are skipped.
export function medicineLabel(medicine) {
  if (!medicine) return '';
  return [clean(medicine.trade_name), ...MEDICINE_DETAILS.map((d) => d.get(medicine))]
    .filter(Boolean)
    .join(' · ');
}

// Labelled details for a list: "concentration: 10 mg · dosage form: TAB · …", "-" when empty.
export function medicineDetailsLine(medicine, t = (k) => k) {
  if (!medicine) return '';
  return MEDICINE_DETAILS.map((d) => `${t(d.label)}: ${d.get(medicine) || '-'}`).join(' · ');
}
