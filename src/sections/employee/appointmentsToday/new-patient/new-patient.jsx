import useSWR from 'swr';
import * as Yup from 'yup';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { useMemo, useState, useEffect } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Card,
  Chip,
  Stack,
  Alert,
  Avatar,
  Button,
  Dialog,
  Divider,
  Tooltip,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  DialogActions,
  DialogContent,
  InputAdornment,
  LinearProgress,
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { useDebounce } from 'src/hooks/use-debounce';
import { useNewScreen } from 'src/hooks/use-new-screen';

import { fDate } from 'src/utils/format-time';
import { addToCalendar } from 'src/utils/calendar';
import axiosInstance, { fetcher, endpoints } from 'src/utils/axios';

import { useAuthContext } from 'src/auth/hooks';
import { useLocales, useTranslate } from 'src/locales';
import {
  useGetCountries,
  useGetAppointmentTypes,
  useGetUSActiveWorkGroups,
  useGetUSActiveWorkShifts,
} from 'src/api';

import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';
import FormProvider from 'src/components/hook-form/form-provider';
import { RHFSelect, RHFTextField, RHFPhoneNumberCustom } from 'src/components/hook-form';

// ----------------------------------------------------------------------
// "Create & book appointment": books a walk-in appointment (now) for a patient in one place.
//
//  1. Appointment details are filled in automatically (the current work shift, the doctor's own
//     work group, the "new visit" type) and shown as a one-line summary; "Change" opens them.
//  2. One search box finds the patient by name, mobile, ID number or patient code — clinic
//     patients first, then other Hakeemna patients — and books them in one click.
//  3. Not found → "New patient" opens a short form pre-filled from what was typed.
//
// Same requests as before: POST appointments (emergency, now) then PATCH book (existing
// patient) or PATCH createPatientAndBookAppoint (new patient).

const PATIENT_SELECT =
  'code sequence_number name_english name_arabic mobile_num1 mobile_num2 identification_num nationality birth_date patient';

const isArabic = (s) => /[؀-ۿ]/.test(s);
const digitsOf = (s) => String(s || '').replace(/\D/g, '');

// What the search box holds → which fields the backend should match. Only one kind of field
// is sent, so a name never pulls in patients that merely share a phone digit, and vice versa.
function searchParams(term) {
  const q = term.trim();
  if (q.length < 2) return null;
  if (/^\d{1,3}-\d+$/.test(q)) return { sequence_number: q };
  if (q.includes('@')) return { email: q };
  const digits = digitsOf(q);
  if (digits.length >= 6 && digits.length >= q.replace(/[\s+()-]/g, '').length) {
    return { mobile_num1: q, identification_num: digits };
  }
  return isArabic(q) ? { name_arabic: q } : { name_english: q };
}

// Is `now` inside the shift's daily hours (handles shifts that cross midnight)?
function shiftIsNow(shift, now = new Date()) {
  if (!shift?.start_time || !shift?.end_time) return false;
  const at = (d) => {
    const t = new Date(now);
    t.setHours(new Date(d).getHours(), new Date(d).getMinutes(), 0, 0);
    return t;
  };
  const start = at(shift.start_time);
  const end = at(shift.end_time);
  return start <= end ? now >= start && now < end : now >= start || now < end;
}

const idOf = (v) => (v && typeof v === 'object' ? v._id : v);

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

function PatientResult({ patient, inClinic, onBook, busy }) {
  const { t } = useTranslate();
  const { currentLang } = useLocales();
  const ar = currentLang.value === 'ar';
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState('');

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
            disabled={busy}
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
  inClinic: PropTypes.bool,
  onBook: PropTypes.func,
  busy: PropTypes.bool,
};

// ----------------------------------------------------------------------

export default function NewAppointmentDialog({ open, close, refetch }) {
  const { user } = useAuthContext();
  const { t } = useTranslate();
  const { currentLang } = useLocales();
  const curLangAr = currentLang.value === 'ar';
  const { enqueueSnackbar } = useSnackbar();
  const { handleAddNew } = useNewScreen();

  const engagement = user?.employee?.employee_engagements?.[user?.employee?.selected_engagement];
  const unitServiceId = engagement?.unit_service?._id;

  const { countriesData } = useGetCountries({ select: 'name_english name_arabic' });
  const { appointmenttypesData } = useGetAppointmentTypes();
  const { workGroupsData } = useGetUSActiveWorkGroups(unitServiceId);
  const { workShiftsData } = useGetUSActiveWorkShifts(unitServiceId);

  const nameOf = (o) =>
    (curLangAr ? o?.name_arabic || o?.name_english : o?.name_english || o?.name_arabic) || '';

  // ---------------------------------------------------------------- appointment details
  // Sensible defaults, so most bookings never open these fields.
  const defaults = useMemo(() => {
    const type =
      appointmenttypesData?.find((x) =>
        /new\s*visit|زيارة\s*جديدة/i.test(`${x.name_english} ${x.name_arabic}`)
      ) || appointmenttypesData?.[0];
    const shift = workShiftsData?.find((s) => shiftIsNow(s)) || workShiftsData?.[0];
    const myGroup = workGroupsData?.find((g) =>
      (g.employees || []).some((e) => String(idOf(e)) === String(engagement?._id))
    );
    const group = myGroup || workGroupsData?.[0];
    return {
      appointment_type: type?._id || '',
      work_shift: shift?._id || '',
      work_group: group?._id || '',
    };
  }, [appointmenttypesData, workShiftsData, workGroupsData, engagement?._id]);

  const [details, setDetails] = useState(defaults);
  const [editDetails, setEditDetails] = useState(false);
  useEffect(() => {
    // Fill a default only where nothing has been chosen yet (data arrives asynchronously).
    setDetails((prev) => ({
      appointment_type: prev.appointment_type || defaults.appointment_type,
      work_shift: prev.work_shift || defaults.work_shift,
      work_group: prev.work_group || defaults.work_group,
    }));
  }, [defaults]);

  const missingDetails = !details.appointment_type || !details.work_shift || !details.work_group;
  const showDetailFields = editDetails || missingDetails;

  const createAppointment = () =>
    axiosInstance.post(endpoints.appointments.all, {
      appointment_type: details.appointment_type,
      start_time: new Date(),
      work_group: details.work_group,
      work_shift: details.work_shift,
      service_types: [],
      emergency: true,
      unit_service: unitServiceId,
      department: workGroupsData.find((g) => g._id === details.work_group)?.department?._id,
    });

  // ---------------------------------------------------------------- patient search
  const [mode, setMode] = useState('search'); // 'search' | 'new'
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
  const clinicPatients = Array.isArray(clinicData) ? clinicData : [];
  // Other Hakeemna patients, minus anyone already listed as a clinic patient.
  const clinicGlobalIds = new Set(
    clinicPatients.map((p) => String(idOf(p.patient))).filter(Boolean)
  );
  const otherPatients = (Array.isArray(globalData) ? globalData : []).filter(
    (p) => !clinicGlobalIds.has(String(p._id))
  );
  const loading = searching || (!!params && (clinicLoading || globalLoading));

  // ---------------------------------------------------------------- booking
  const [busy, setBusy] = useState(false);

  const errorText = (error) =>
    (curLangAr ? error?.arabic_message : error?.message) ||
    error?.message ||
    t('something went wrong');

  const finish = () => {
    setTerm('');
    setMode('search');
    setEditDetails(false);
    refetch?.();
    close();
  };

  const bookExisting = async (patient, note) => {
    if (missingDetails) {
      setEditDetails(true);
      enqueueSnackbar(t('choose the appointment type, work shift and work group first'), {
        variant: 'warning',
      });
      return;
    }
    setBusy(true);
    try {
      const { data: appointment } = await createAppointment();
      const body = { note, lang: curLangAr };
      if (patient.__inClinic) {
        body.unit_service_patient = patient._id;
        body.patient = idOf(patient.patient);
      } else {
        body.patient = patient._id;
      }
      await axiosInstance.patch(endpoints.appointments.book(appointment?._id), body);
      await addToCalendar(appointment);
      enqueueSnackbar(t('booked successfully!'));
      finish();
    } catch (error) {
      enqueueSnackbar(errorText(error), { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------- new patient form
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
  const newMobile = watch('mobile_num1');
  const debouncedMobile = useDebounce(newMobile, 500);
  const mobileCheck = mode === 'new' && digitsOf(debouncedMobile).length >= 9;
  const { data: sameMobileClinic } = useSWR(
    mobileCheck
      ? [
          endpoints.usPatients.find,
          { params: { mobile_num1: debouncedMobile, select: PATIENT_SELECT } },
        ]
      : null,
    fetcher
  );
  const { data: sameMobileGlobal } = useSWR(
    mobileCheck
      ? [
          endpoints.patients.find,
          { params: { mobile_num1: debouncedMobile, select: PATIENT_SELECT } },
        ]
      : null,
    fetcher
  );
  const duplicateClinic = Array.isArray(sameMobileClinic) ? sameMobileClinic : [];
  const dupClinicIds = new Set(duplicateClinic.map((p) => String(idOf(p.patient))).filter(Boolean));
  const duplicateGlobal = (Array.isArray(sameMobileGlobal) ? sameMobileGlobal : []).filter(
    (p) => !dupClinicIds.has(String(p._id))
  );

  const onCreate = handleSubmit(async (data) => {
    if (missingDetails) {
      setEditDetails(true);
      enqueueSnackbar(t('choose the appointment type, work shift and work group first'), {
        variant: 'warning',
      });
      return;
    }
    try {
      const { data: appointment } = await createAppointment();
      await axiosInstance.patch(
        endpoints.appointments.patient.createPatientAndBookAppoint(appointment?._id),
        {
          ...data,
          ...details,
          unit_service: unitServiceId,
          start_time: new Date(),
          service_types: [],
          lang: curLangAr,
        }
      );
      await addToCalendar(appointment);
      enqueueSnackbar(t('created successfully!'));
      finish();
    } catch (error) {
      enqueueSnackbar(errorText(error), { variant: 'error' });
    }
  });

  // ---------------------------------------------------------------- render helpers
  const detailSelect = (field, label, options, addPath) => (
    <TextField
      select
      fullWidth
      size="small"
      label={label}
      value={details[field] || ''}
      error={!details[field]}
      onChange={(e) => setDetails((prev) => ({ ...prev, [field]: e.target.value }))}
    >
      {options.map((o) => (
        <MenuItem key={o._id} value={o._id}>
          {nameOf(o)}
        </MenuItem>
      ))}
      {addPath && <Divider />}
      {addPath && (
        <MenuItem onClick={() => handleAddNew(addPath)} sx={{ color: 'info.main', gap: 1 }}>
          <Iconify icon="material-symbols:new-window-sharp" width={18} />
          {t('Add new')}
        </MenuItem>
      )}
    </TextField>
  );

  const typeName = nameOf(appointmenttypesData?.find((x) => x._id === details.appointment_type));
  const shiftName = nameOf(workShiftsData?.find((x) => x._id === details.work_shift));
  const groupName = nameOf(workGroupsData?.find((x) => x._id === details.work_group));

  const resultSection = (title, list, inClinic) =>
    list.length > 0 && (
      <Box>
        <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
          {title} ({list.length})
        </Typography>
        <Stack spacing={1}>
          {list.slice(0, 20).map((p) => (
            <PatientResult
              key={p._id}
              patient={{ ...p, __inClinic: inClinic }}
              inClinic={inClinic}
              busy={busy}
              onBook={bookExisting}
            />
          ))}
          {list.length > 20 && (
            <Typography variant="caption" color="text.secondary">
              {t('showing the first 20 — type more of the name to narrow the list')}
            </Typography>
          )}
        </Stack>
      </Box>
    );

  // ---------------------------------------------------------------- render
  return (
    <Dialog
      fullWidth
      maxWidth="md"
      open={open}
      onClose={busy || isSubmitting ? undefined : close}
      PaperProps={{ sx: { height: { md: '88vh' } } }}
    >
      <DialogTitle sx={{ pb: 1.5 }}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Iconify icon="mdi:calendar-plus" width={26} sx={{ color: 'primary.main' }} />
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            {t('create & book appointment')}
          </Typography>
          <IconButton onClick={close} disabled={busy || isSubmitting}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* 1 · appointment details */}
        <Box>
          <Stack direction="row" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
              1. {t('appointment details')}
            </Typography>
            {!missingDetails && (
              <Button
                size="small"
                onClick={() => setEditDetails((v) => !v)}
                startIcon={
                  <Iconify
                    icon={editDetails ? 'eva:checkmark-fill' : 'solar:pen-bold'}
                    width={16}
                  />
                }
              >
                {editDetails ? t('done') : t('change')}
              </Button>
            )}
          </Stack>

          {!showDetailFields ? (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip
                icon={<Iconify icon="solar:clock-circle-bold" width={16} />}
                label={`${t('now')} · ${new Date().toLocaleTimeString(curLangAr ? 'ar' : 'en', { hour: '2-digit', minute: '2-digit' })}`}
                variant="soft"
                color="primary"
              />
              <Tooltip title={t('appointment type')}>
                <Chip label={typeName} variant="outlined" />
              </Tooltip>
              <Tooltip title={t('work shift')}>
                <Chip label={shiftName} variant="outlined" />
              </Tooltip>
              <Tooltip title={t('work group')}>
                <Chip label={groupName} variant="outlined" />
              </Tooltip>
            </Stack>
          ) : (
            <Box display="grid" gap={2} gridTemplateColumns={{ xs: '1fr', sm: 'repeat(3, 1fr)' }}>
              {detailSelect('appointment_type', t('appointment type'), appointmenttypesData || [])}
              {detailSelect(
                'work_shift',
                t('work shift'),
                workShiftsData || [],
                paths.unitservice.tables.workshifts.new
              )}
              {detailSelect(
                'work_group',
                t('work group'),
                workGroupsData || [],
                paths.unitservice.tables.workgroups.new
              )}
            </Box>
          )}
        </Box>

        <Divider />

        {/* 2 · patient */}
        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
            2. {t('patient')}
          </Typography>

          {mode === 'search' && (
            <>
              <TextField
                autoFocus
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
              <Box sx={{ height: 4, mt: 0.5 }}>{loading && <LinearProgress />}</Box>

              <Box sx={{ flexGrow: 1, overflowY: 'auto', mt: 1.5, pr: 0.5 }}>
                {!searchParams(term) && (
                  <Stack
                    alignItems="center"
                    spacing={1}
                    sx={{ py: 5, color: 'text.secondary', textAlign: 'center' }}
                  >
                    <Iconify
                      icon="solar:user-search-bold-duotone"
                      width={48}
                      sx={{ opacity: 0.5 }}
                    />
                    <Typography variant="body2">
                      {t(
                        'type at least 2 letters of the name, or the mobile, ID number or patient code'
                      )}
                    </Typography>
                  </Stack>
                )}

                {!!params && !loading && (
                  <Stack spacing={2.5}>
                    {resultSection(t('clinic patients'), clinicPatients, true)}
                    {resultSection(t('other hakeemna patients'), otherPatients, false)}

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
              </Box>
            </>
          )}

          {mode === 'new' && (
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

                <Box
                  display="grid"
                  gap={2}
                  gridTemplateColumns={{ xs: '1fr', sm: 'repeat(2, 1fr)' }}
                >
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

                {(duplicateClinic.length > 0 || duplicateGlobal.length > 0) && (
                  <Alert severity="warning" variant="outlined">
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>
                      {t('this mobile number already belongs to')}:
                    </Typography>
                    <Stack spacing={1}>
                      {[
                        ...duplicateClinic.map((p) => ({ ...p, __inClinic: true })),
                        ...duplicateGlobal,
                      ]
                        .slice(0, 3)
                        .map((p) => (
                          <PatientResult
                            key={p._id}
                            patient={p}
                            inClinic={!!p.__inClinic}
                            busy={busy}
                            onBook={bookExisting}
                          />
                        ))}
                    </Stack>
                    <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
                      {t('book them instead, or continue if this is a different person')}
                    </Typography>
                  </Alert>
                )}
              </Stack>
            </FormProvider>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        {mode === 'search' && (
          <Button
            variant="outlined"
            onClick={openNewPatient}
            startIcon={<Iconify icon="mingcute:user-add-line" />}
            sx={{ mr: 'auto' }}
          >
            {t('new patient')}
          </Button>
        )}
        <Button color="inherit" variant="outlined" onClick={close} disabled={busy || isSubmitting}>
          {t('cancel')}
        </Button>
        {mode === 'new' && (
          <LoadingButton
            variant="contained"
            loading={isSubmitting}
            onClick={onCreate}
            startIcon={<Iconify icon="mdi:calendar-check" />}
          >
            {t('create new patient and book')}
          </LoadingButton>
        )}
      </DialogActions>
    </Dialog>
  );
}

NewAppointmentDialog.propTypes = {
  open: PropTypes.bool,
  close: PropTypes.func,
  refetch: PropTypes.func,
};
