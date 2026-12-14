import useSWR from 'swr';
import * as Yup from 'yup';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Card,
  Stack,
  Alert,
  Avatar,
  Button,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  InputAdornment,
  LinearProgress,
} from '@mui/material';

import { useDebounce } from 'src/hooks/use-debounce';

import { fDate } from 'src/utils/format-time';
import { fetcher, endpoints } from 'src/utils/axios';

import { useGetCountries } from 'src/api';
import { useLocales, useTranslate } from 'src/locales';

import Iconify from 'src/components/iconify';
import FormProvider from 'src/components/hook-form/form-provider';
import { RHFSelect, RHFTextField, RHFPhoneNumberCustom } from 'src/components/hook-form';

// ----------------------------------------------------------------------
// Finds the patient for a booking, or registers a new one. Used by "Create & book appointment"
// (appointments today) and by both "Book appointment" pages.
//
//  • One search box: name, mobile, ID number or patient code. Clinic patients are listed first,
//    then other Hakeemna patients; each is booked with one click after an identity check.
//  • "New patient" opens a short form pre-filled from what was typed, and warns when that mobile
//    already belongs to a patient (offering to book them instead).
//
// The caller does the booking:
//   onBookExisting(patient, note)  patient.__inClinic tells a clinic (unit service) patient
//                                  from a Hakeemna one
//   onCreateNew(formValues)        name_english, name_arabic, mobile_num1, mobile_num2,
//                                  nationality, identification_num, note

const PATIENT_SELECT =
  'code sequence_number name_english name_arabic mobile_num1 mobile_num2 identification_num nationality birth_date patient';

const isArabic = (s) => /[؀-ۿ]/.test(s);
const digitsOf = (s) => String(s || '').replace(/\D/g, '');
const idOf = (v) => (v && typeof v === 'object' ? v._id : v);

// What the search box holds → which fields the backend should match. Only one kind of field is
// sent, so a name never pulls in patients that merely share a phone digit, and vice versa.
export function searchParams(term) {
  const q = String(term || '').trim();
  if (q.length < 2) return null;
  if (/^\d{1,3}-\d+$/.test(q)) return { sequence_number: q };
  if (q.includes('@')) return { email: q };
  const digits = digitsOf(q);
  if (digits.length >= 6 && digits.length >= q.replace(/[\s+()-]/g, '').length) {
    return { mobile_num1: q, identification_num: digits };
  }
  return isArabic(q) ? { name_arabic: q } : { name_english: q };
}

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

// ----------------------------------------------------------------------

function PatientResult({ patient, onBook, busy, disabled }) {
  const { t } = useTranslate();
  const { currentLang } = useLocales();
  const ar = currentLang.value === 'ar';
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState('');
  const inClinic = !!patient.__inClinic;

  const primary =
    (ar ? patient.name_arabic : patient.name_english) ||
    patient.name_english ||
    patient.name_arabic;
  const secondary = ar ? patient.name_english : patient.name_arabic;
  const code =
    patient.sequence_number && patient.nationality?.code !== undefined
      ? `${String(patient.nationality.code).padStart(3, '0')}-${patient.sequence_number}`
      : patient.code;

  return (
    <Card variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Avatar
          sx={{
            bgcolor: inClinic ? 'primary.lighter' : 'grey.200',
            color: inClinic ? 'primary.dark' : 'text.secondary',
          }}
        >
          {initials(patient.name_english || patient.name_arabic)}
        </Avatar>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap>
            {primary}
          </Typography>
          {secondary && (
            <Typography variant="caption" color="text.secondary" noWrap component="div">
              {secondary}
            </Typography>
          )}
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
            {patient.mobile_num1 && (
              <Typography variant="caption" color="text.secondary" dir="ltr">
                <Iconify icon="solar:phone-bold" width={12} sx={{ mr: 0.5, verticalAlign: -1 }} />
                {patient.mobile_num1}
              </Typography>
            )}
            {patient.identification_num && (
              <Typography variant="caption" color="text.secondary">
                {t('ID number')}: {patient.identification_num}
              </Typography>
            )}
            {code && (
              <Typography variant="caption" color="text.secondary">
                {t('code')}: {code}
              </Typography>
            )}
            {patient.birth_date && (
              <Typography variant="caption" color="text.secondary">
                {fDate(patient.birth_date)}
              </Typography>
            )}
          </Stack>
        </Box>
        {!confirming && (
          <Button
            variant="contained"
            size="small"
            disabled={busy || disabled}
            onClick={() => setConfirming(true)}
            startIcon={<Iconify icon="mdi:calendar-check" />}
            sx={{ flexShrink: 0 }}
          >
            {t('book')}
          </Button>
        )}
      </Stack>

      {confirming && (
        <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 1, bgcolor: 'background.neutral' }}>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t(
              'Confirm this is the right patient: check at least three details (name, mobile, ID, birth date).'
            )}
          </Typography>
          <TextField
            fullWidth
            size="small"
            label={t('note')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            sx={{ mb: 1.5 }}
          />
          <Stack direction="row" spacing={1} justifyContent="flex-end">
            <Button
              size="small"
              color="inherit"
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              {t('cancel')}
            </Button>
            <LoadingButton
              size="small"
              variant="contained"
              loading={busy}
              onClick={() => onBook(patient, note)}
            >
              {t('confirm booking')}
            </LoadingButton>
          </Stack>
        </Box>
      )}
    </Card>
  );
}

PatientResult.propTypes = {
  patient: PropTypes.object,
  onBook: PropTypes.func,
  busy: PropTypes.bool,
  disabled: PropTypes.bool,
};

// ----------------------------------------------------------------------

export default function PatientPicker({ onBookExisting, onCreateNew, disabled, autoFocus }) {
  const { t } = useTranslate();
  const { currentLang } = useLocales();
  const curLangAr = currentLang.value === 'ar';
  const { countriesData } = useGetCountries({ select: 'name_english name_arabic' });
  const nameOf = (o) =>
    (curLangAr ? o?.name_arabic || o?.name_english : o?.name_english || o?.name_arabic) || '';

  const [mode, setMode] = useState('search'); // 'search' | 'new'
  const [busy, setBusy] = useState(false);

  // ---------------------------------------------------------------- search
  const [term, setTerm] = useState('');
  const debouncedTerm = useDebounce(term, 400);
  const params = searchParams(debouncedTerm);
  const searching = !!searchParams(term) && term !== debouncedTerm;

  // No previous data is kept between searches: a result is always for what is typed now.
  const { data: clinicData, isLoading: clinicLoading } = useSWR(
    params ? [endpoints.usPatients.find, { params: { ...params, select: PATIENT_SELECT } }] : null,
    fetcher
  );
  const { data: globalData, isLoading: globalLoading } = useSWR(
    params ? [endpoints.patients.find, { params: { ...params, select: PATIENT_SELECT } }] : null,
    fetcher
  );
  const clinicPatients = (Array.isArray(clinicData) ? clinicData : []).map((p) => ({
    ...p,
    __inClinic: true,
  }));
  // Other Hakeemna patients, minus anyone already listed as a clinic patient.
  const clinicGlobalIds = new Set(
    clinicPatients.map((p) => String(idOf(p.patient))).filter(Boolean)
  );
  const otherPatients = (Array.isArray(globalData) ? globalData : []).filter(
    (p) => !clinicGlobalIds.has(String(p._id))
  );
  const loading = searching || (!!params && (clinicLoading || globalLoading));

  const book = async (patient, note) => {
    setBusy(true);
    try {
      await onBookExisting({ ...patient, patient: idOf(patient.patient) }, note);
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------- new patient
  const jordanId = countriesData?.find((c) =>
    /jordan|الأردن|الاردن/i.test(`${c.name_english} ${c.name_arabic}`)
  )?._id;

  const NewPatientSchema = Yup.object().shape({
    name_english: Yup.string(),
    name_arabic: Yup.string().test(
      'one-name',
      t('enter the name in arabic or english'),
      (v, ctx) => !!(v?.trim() || ctx.parent.name_english?.trim())
    ),
    mobile_num1: Yup.string().test(
      'phone',
      t('enter a valid mobile number'),
      (v) => digitsOf(v).length >= 9
    ),
    mobile_num2: Yup.string(),
    nationality: Yup.string().required(t('required field')),
    identification_num: Yup.string(),
    note: Yup.string(),
  });

  const methods = useForm({
    mode: 'onSubmit',
    resolver: yupResolver(NewPatientSchema),
    defaultValues: {
      name_english: '',
      name_arabic: '',
      mobile_num1: '',
      mobile_num2: '',
      nationality: '',
      identification_num: '',
      note: '',
    },
  });
  const {
    reset,
    setValue,
    watch,
    handleSubmit,
    formState: { isSubmitting },
  } = methods;

  // Opening the form carries over what was typed in the search box.
  const openNewPatient = () => {
    const q = term.trim();
    const digits = digitsOf(q);
    reset({
      name_english: q && !isArabic(q) && digits.length < 6 ? q : '',
      name_arabic: q && isArabic(q) ? q : '',
      mobile_num1: digits.length >= 9 ? `+962${digits.slice(-9)}` : '',
      mobile_num2: '',
      nationality: jordanId || '',
      identification_num: '',
      note: '',
    });
    setMode('new');
  };

  useEffect(() => {
    if (mode === 'new' && !watch('nationality') && jordanId) setValue('nationality', jordanId);
  }, [mode, jordanId, setValue, watch]);

  // While filling the new patient, warn if that mobile already belongs to someone.
  const debouncedMobile = useDebounce(watch('mobile_num1'), 500);
  const mobileCheck = mode === 'new' && digitsOf(debouncedMobile).length >= 9;
  const mobileParams = { params: { mobile_num1: debouncedMobile, select: PATIENT_SELECT } };
  const { data: sameMobileClinic } = useSWR(
    mobileCheck ? [endpoints.usPatients.find, mobileParams] : null,
    fetcher
  );
  const { data: sameMobileGlobal } = useSWR(
    mobileCheck ? [endpoints.patients.find, mobileParams] : null,
    fetcher
  );
  const duplicateClinic = (Array.isArray(sameMobileClinic) ? sameMobileClinic : []).map((p) => ({
    ...p,
    __inClinic: true,
  }));
  const dupClinicIds = new Set(duplicateClinic.map((p) => String(idOf(p.patient))).filter(Boolean));
  const duplicates = [
    ...duplicateClinic,
    ...(Array.isArray(sameMobileGlobal) ? sameMobileGlobal : []).filter(
      (p) => !dupClinicIds.has(String(p._id))
    ),
  ];

  const onCreate = handleSubmit(async (data) => {
    await onCreateNew(data);
  });

  // ---------------------------------------------------------------- render
  const resultSection = (title, list) =>
    list.length > 0 && (
      <Box>
        <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
          {title} ({list.length})
        </Typography>
        <Stack spacing={1}>
          {list.slice(0, 20).map((p) => (
            <PatientResult key={p._id} patient={p} busy={busy} disabled={disabled} onBook={book} />
          ))}
          {list.length > 20 && (
            <Typography variant="caption" color="text.secondary">
              {t('showing the first 20 — type more of the name to narrow the list')}
            </Typography>
          )}
        </Stack>
      </Box>
    );

  if (mode === 'new') {
    return (
      <FormProvider methods={methods} onSubmit={onCreate}>
        <Stack spacing={2}>
          <Button
            size="small"
            color="inherit"
            onClick={() => setMode('search')}
            startIcon={
              <Iconify icon={curLangAr ? 'eva:arrow-forward-fill' : 'eva:arrow-back-fill'} />
            }
            sx={{ alignSelf: 'flex-start' }}
          >
            {t('back to search')}
          </Button>

          <Box display="grid" gap={2} gridTemplateColumns={{ xs: '1fr', sm: 'repeat(2, 1fr)' }}>
            <RHFTextField name="name_arabic" label={t('patient name in arabic')} />
            <RHFTextField name="name_english" label={t('patient name in english')} />
            <RHFPhoneNumberCustom name="mobile_num1" label={`${t('mobile number')} *`} />
            <RHFPhoneNumberCustom name="mobile_num2" label={t('alternative mobile number')} />
            <RHFSelect name="nationality" label={`${t('nationality')} *`}>
              {countriesData.map((c) => (
                <MenuItem key={c._id} value={c._id}>
                  {nameOf(c)}
                </MenuItem>
              ))}
            </RHFSelect>
            <RHFTextField name="identification_num" label={t('ID number')} />
          </Box>
          <RHFTextField multiline rows={2} name="note" label={t('note')} />

          {duplicates.length > 0 && (
            <Alert severity="warning" variant="outlined">
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                {t('this mobile number already belongs to')}:
              </Typography>
              <Stack spacing={1}>
                {duplicates.slice(0, 3).map((p) => (
                  <PatientResult
                    key={p._id}
                    patient={p}
                    busy={busy}
                    disabled={disabled}
                    onBook={book}
                  />
                ))}
              </Stack>
              <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
                {t('book them instead, or continue if this is a different person')}
              </Typography>
            </Alert>
          )}

          <Stack direction="row" justifyContent="flex-end">
            <LoadingButton
              type="submit"
              variant="contained"
              loading={isSubmitting}
              disabled={disabled}
              startIcon={<Iconify icon="mdi:calendar-check" />}
            >
              {t('create new patient and book')}
            </LoadingButton>
          </Stack>
        </Stack>
      </FormProvider>
    );
  }

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1.5} alignItems="flex-start">
        <TextField
          autoFocus={autoFocus}
          fullWidth
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={t('search by name, mobile, ID number or patient code')}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Iconify icon="eva:search-fill" sx={{ color: 'text.disabled' }} />
              </InputAdornment>
            ),
            endAdornment: term && (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setTerm('')}>
                  <Iconify icon="mingcute:close-line" width={18} />
                </IconButton>
              </InputAdornment>
            ),
          }}
        />
        <Button
          variant="outlined"
          onClick={openNewPatient}
          startIcon={<Iconify icon="mingcute:user-add-line" />}
          sx={{ flexShrink: 0, height: 54 }}
        >
          {t('new patient')}
        </Button>
      </Stack>
      <Box sx={{ height: 4 }}>{loading && <LinearProgress />}</Box>

      {!searchParams(term) && (
        <Stack
          alignItems="center"
          spacing={1}
          sx={{ py: 4, color: 'text.secondary', textAlign: 'center' }}
        >
          <Iconify icon="solar:user-search-bold-duotone" width={48} sx={{ opacity: 0.5 }} />
          <Typography variant="body2">
            {t('type at least 2 letters of the name, or the mobile, ID number or patient code')}
          </Typography>
        </Stack>
      )}

      {!!params && !loading && (
        <Stack spacing={2.5}>
          {resultSection(t('clinic patients'), clinicPatients)}
          {resultSection(t('other hakeemna patients'), otherPatients)}

          {!clinicPatients.length && !otherPatients.length && (
            <Stack alignItems="center" spacing={1} sx={{ py: 4, textAlign: 'center' }}>
              <Iconify
                icon="solar:user-cross-bold-duotone"
                width={44}
                sx={{ color: 'text.disabled' }}
              />
              <Typography variant="body2" color="text.secondary">
                {t('no patient matches')} &ldquo;{debouncedTerm}&rdquo;
              </Typography>
              <Button
                variant="contained"
                onClick={openNewPatient}
                startIcon={<Iconify icon="mingcute:user-add-fill" />}
              >
                {t('add as new patient')}
              </Button>
            </Stack>
          )}
        </Stack>
      )}
    </Stack>
  );
}

PatientPicker.propTypes = {
  onBookExisting: PropTypes.func.isRequired,
  onCreateNew: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  autoFocus: PropTypes.bool,
};
