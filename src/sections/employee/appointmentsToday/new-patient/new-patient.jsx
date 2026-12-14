import PropTypes from 'prop-types';
import { useMemo, useState, useEffect } from 'react';

import {
  Box,
  Chip,
  Stack,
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
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { useNewScreen } from 'src/hooks/use-new-screen';

import { addToCalendar } from 'src/utils/calendar';
import axiosInstance, { endpoints } from 'src/utils/axios';

import { useAuthContext } from 'src/auth/hooks';
import { useLocales, useTranslate } from 'src/locales';
import {
  useGetAppointmentTypes,
  useGetUSActiveWorkGroups,
  useGetUSActiveWorkShifts,
} from 'src/api';

import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';

import PatientPicker from 'src/sections/shared/patient-picker/patient-picker';

// ----------------------------------------------------------------------
// "Create & book appointment": books a walk-in appointment (now) for a patient in one place.
//
//  1. Appointment details are filled in automatically (the current work shift, the doctor's own
//     work group, the "new visit" type) and shown as a one-line summary; "Change" opens them.
//  2. The patient is found or registered with the shared PatientPicker.
//
// Same requests as before: POST appointments (emergency, now) then PATCH book (existing
// patient) or PATCH createPatientAndBookAppoint (new patient).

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

export default function NewAppointmentDialog({ open, close, refetch }) {
  const { user } = useAuthContext();
  const { t } = useTranslate();
  const { currentLang } = useLocales();
  const curLangAr = currentLang.value === 'ar';
  const { enqueueSnackbar } = useSnackbar();
  const { handleAddNew } = useNewScreen();

  const engagement = user?.employee?.employee_engagements?.[user?.employee?.selected_engagement];
  const unitServiceId = engagement?.unit_service?._id;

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

  // ---------------------------------------------------------------- booking
  const errorText = (error) =>
    (curLangAr ? error?.arabic_message : error?.message) ||
    error?.message ||
    t('something went wrong');

  const detailsReady = () => {
    if (!missingDetails) return true;
    setEditDetails(true);
    enqueueSnackbar(t('choose the appointment type, work shift and work group first'), {
      variant: 'warning',
    });
    return false;
  };

  const finish = (message) => {
    enqueueSnackbar(message);
    setEditDetails(false);
    refetch?.();
    close();
  };

  const bookExisting = async (patient, note) => {
    if (!detailsReady()) return;
    try {
      const { data: appointment } = await createAppointment();
      const body = { note, lang: curLangAr };
      if (patient.__inClinic) {
        body.unit_service_patient = patient._id;
        body.patient = patient.patient;
      } else {
        body.patient = patient._id;
      }
      await axiosInstance.patch(endpoints.appointments.book(appointment?._id), body);
      await addToCalendar(appointment);
      finish(t('booked successfully!'));
    } catch (error) {
      enqueueSnackbar(errorText(error), { variant: 'error' });
    }
  };

  const createNew = async (patientData) => {
    if (!detailsReady()) return;
    try {
      const { data: appointment } = await createAppointment();
      await axiosInstance.patch(
        endpoints.appointments.patient.createPatientAndBookAppoint(appointment?._id),
        {
          ...patientData,
          ...details,
          unit_service: unitServiceId,
          start_time: new Date(),
          service_types: [],
          lang: curLangAr,
        }
      );
      await addToCalendar(appointment);
      finish(t('created successfully!'));
    } catch (error) {
      enqueueSnackbar(errorText(error), { variant: 'error' });
    }
  };

  // ---------------------------------------------------------------- render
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
  const nowText = new Date().toLocaleTimeString(curLangAr ? 'ar' : 'en', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Dialog
      fullWidth
      maxWidth="md"
      open={open}
      onClose={close}
      PaperProps={{ sx: { height: { md: '88vh' } } }}
    >
      <DialogTitle sx={{ pb: 1.5 }}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Iconify icon="mdi:calendar-plus" width={26} sx={{ color: 'primary.main' }} />
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            {t('create & book appointment')}
          </Typography>
          <IconButton onClick={close}>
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
                label={`${t('now')} · ${nowText}`}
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
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
            2. {t('patient')}
          </Typography>
          <PatientPicker autoFocus onBookExisting={bookExisting} onCreateNew={createNew} />
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button color="inherit" variant="outlined" onClick={close}>
          {t('cancel')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

NewAppointmentDialog.propTypes = {
  open: PropTypes.bool,
  close: PropTypes.func,
  refetch: PropTypes.func,
};
