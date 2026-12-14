import isEqual from 'lodash/isEqual';
import { useState, useEffect, useCallback } from 'react';

import Select from '@mui/material/Select';
import Divider from '@mui/material/Divider';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import InputLabel from '@mui/material/InputLabel';
import FormControl from '@mui/material/FormControl';
import OutlinedInput from '@mui/material/OutlinedInput';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import { Box, Card, Button, MenuItem, IconButton } from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';
import { useRouter, useSearchParams } from 'src/routes/hooks';

import { useBoolean } from 'src/hooks/use-boolean';

import { addToCalendar } from 'src/utils/calendar';
import { useUnitTime } from 'src/utils/format-time';
import axiosInstance, { endpoints } from 'src/utils/axios';

import { useAuthContext } from 'src/auth/hooks';
import { useLocales, useTranslate } from 'src/locales';
import { useAclGuard } from 'src/auth/guard/acl-guard';
import { useGetAppointment, useGetUSAppointments, useGetEmployeeActiveWorkGroups } from 'src/api';

import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';
import CustomBreadcrumbs from 'src/components/custom-breadcrumbs';

import PatientPicker from 'src/sections/shared/patient-picker/patient-picker';

import BookDetails from '../book-details';
import AddEmegencyAppointment from '../add-emergency-appointment';

// ----------------------------------------------------------------------
// Book appointment (clinic): pick a free slot, then pick or register the patient underneath it.
// The patient step uses the shared PatientPicker (one search box; clinic patients, then other
// Hakeemna patients; "New patient" form). Same requests as before: PATCH book(slot) for an
// existing patient, PATCH createPatientAndBookAppoint(slot) for a new one.

const defaultFilters = {
  status: 'available',
  work_group: null,
  startTime: null,
  endTime: null,
};

export default function TableCreateView() {
  const { user } = useAuthContext();
  const router = useRouter();

  const { t } = useTranslate();
  const { currentLang } = useLocales();
  const curLangAr = currentLang.value === 'ar';

  const { myunitTime } = useUnitTime();
  const addModal = useBoolean();
  const checkAcl = useAclGuard();
  const { enqueueSnackbar } = useSnackbar();

  const engagement = user?.employee?.employee_engagements?.[user?.employee.selected_engagement];

  const [filters, setFilters] = useState(defaultFilters);
  const canReset = !isEqual(filters, defaultFilters);

  const searchParams = useSearchParams();
  const appointment = searchParams.get('appointment');
  const day = searchParams.get('day');

  const [selectedDate, setSelectedDate] = useState(day ? new Date(day) : new Date());

  const { appointmentsData, AppointDates, loading, refetch } = useGetUSAppointments(
    engagement?.unit_service?._id,
    {
      ...filters,
      startDate: selectedDate,
      select: 'start_time',
    }
  );

  useEffect(() => {
    if (!loading && !appointmentsData.length && AppointDates.length) {
      setSelectedDate(AppointDates[0]);
    }
  }, [loading, appointmentsData.length, AppointDates]);

  const [selected, setSelected] = useState(appointment);

  const { workGroupsData } = useGetEmployeeActiveWorkGroups(engagement?._id);
  const { data: selectedAppointData } = useGetAppointment(selected, { select: 'work_group' });

  const selectedAppointment = appointmentsData.find((one) => one._id === selected);

  const errorText = (error) =>
    (curLangAr ? error?.arabic_message : error?.message) ||
    error?.message ||
    t('something went wrong');

  const bookExisting = async (patient, note) => {
    try {
      const body = { note, lang: curLangAr };
      if (patient.__inClinic) {
        body.unit_service_patient = patient._id;
        body.patient = patient.patient;
      } else {
        body.patient = patient._id;
      }
      await axiosInstance.patch(endpoints.appointments.book(selected), body);
      await addToCalendar(selectedAppointment);
      enqueueSnackbar(t('booked successfully!'));
      router.back();
    } catch (error) {
      enqueueSnackbar(errorText(error), { variant: 'error' });
      refetch();
    }
  };

  const createNew = async (patientData) => {
    try {
      await axiosInstance.patch(
        endpoints.appointments.patient.createPatientAndBookAppoint(selected),
        {
          ...patientData,
          work_group: selectedAppointData?.work_group,
          unit_service: engagement?.unit_service?._id,
          lang: curLangAr,
        }
      );
      await addToCalendar(selectedAppointment);
      enqueueSnackbar(t('created successfully!'));
      router.back();
    } catch (error) {
      enqueueSnackbar(errorText(error), { variant: 'error' });
      refetch();
    }
  };

  const handleResetFilters = useCallback(() => {
    setFilters(defaultFilters);
  }, []);

  const timePicker = (key, label) => (
    <TimePicker
      closeOnSelect
      viewRenderers={{
        hours: renderTimeViewClock,
        minutes: renderTimeViewClock,
        seconds: renderTimeViewClock,
      }}
      slots={{ actionBar: 'cancel' }}
      ampm={false}
      format="hh:mm a"
      minutesStep={5}
      label={label}
      value={myunitTime(filters[key])}
      onChange={(newValue) => setFilters((prev) => ({ ...prev, [key]: myunitTime(newValue) }))}
      slotProps={{ textField: { fullWidth: true, size: 'small' } }}
      sx={{ width: { xs: 1, md: 200 } }}
    />
  );

  return (
    <>
      <Container maxWidth="xl">
        <CustomBreadcrumbs
          heading={t('Book Appointment')}
          links={[
            { name: t('dashboard'), href: paths.employee.root },
            { name: t('appointments'), href: paths.employee.appointments.root },
            { name: t('book') },
          ]}
          action={
            checkAcl('appointments:create') && (
              <Button
                component={RouterLink}
                onClick={() => addModal.onTrue()}
                variant="contained"
                startIcon={<Iconify icon="mingcute:add-line" />}
                sx={{ bgcolor: 'error.dark', '&:hover': { bgcolor: 'error.main' } }}
              >
                {t('new appointment')}
              </Button>
            )
          }
          sx={{ mb: { xs: 3, md: 5 } }}
        />

        <Card sx={{ px: 3, pb: 3, pt: 2 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            1. {t('Appointment details')}
          </Typography>
          <Box sx={{ mb: 3, mt: 2 }} gap={2} display="flex" flexWrap="wrap" alignItems="center">
            <Typography variant="body2" color="text.secondary">
              {t('filters')}:
            </Typography>
            <FormControl sx={{ width: { xs: 1, md: 200 } }}>
              <InputLabel shrink>{t('work group')}</InputLabel>
              <Select
                value={filters.group || ''}
                onChange={(event) => setFilters((prev) => ({ ...prev, group: event.target.value }))}
                size="small"
                input={<OutlinedInput notched label={t('work group')} />}
              >
                {workGroupsData.map((option) => (
                  <MenuItem key={option._id} value={option._id}>
                    {curLangAr ? option?.name_arabic : option?.name_english}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {timePicker('startTime', t('from time'))}
            {timePicker('endTime', t('to time'))}
            {canReset && (
              <IconButton sx={{ color: 'error.main' }} onClick={handleResetFilters}>
                <Iconify icon="solar:trash-bin-trash-bold" />
              </IconButton>
            )}
          </Box>

          <Divider sx={{ borderStyle: 'dashed' }} />

          {!loading && (
            <BookDetails
              selected={selected}
              AppointDates={AppointDates}
              loading={loading}
              setSelected={setSelected}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              list={appointmentsData}
            />
          )}

          <Divider sx={{ borderStyle: 'dashed', my: 2 }} />
          <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
            2. {t('Patient information')}
          </Typography>
          {selected ? (
            <PatientPicker onBookExisting={bookExisting} onCreateNew={createNew} />
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
              {t('choose an appointment time first')}
            </Typography>
          )}
        </Card>
      </Container>
      <AddEmegencyAppointment refetch={refetch} open={addModal.value} onClose={addModal.onFalse} />
    </>
  );
}
