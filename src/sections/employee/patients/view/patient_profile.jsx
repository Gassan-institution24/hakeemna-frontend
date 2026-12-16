import { useParams } from 'react-router';
import { useMemo, useState } from 'react';

import { LoadingButton } from '@mui/lab';
import { Button, Tooltip } from '@mui/material';

import { paths } from 'src/routes/paths';

import { useTranslate } from 'src/locales';
import { useGetOneUSPatient } from 'src/api';

import Iconify from 'src/components/iconify';

import PatientLabOrders from 'src/sections/lab/view/patient-lab-orders';
import PatientOverview from 'src/sections/shared/patient-profile/overview';
import { mergeUsPatient } from 'src/sections/shared/patient-profile/utils';
import PatientVisits from 'src/sections/shared/patient-profile/patient-visits';
import GuestCallDialog from 'src/sections/shared/patient-profile/guest-call-dialog';
import PatientProfileShell from 'src/sections/shared/patient-profile/patient-profile-shell';
import { useProfileSection } from 'src/sections/shared/patient-profile/use-profile-section';
import { usePatientVideoCall } from 'src/sections/shared/patient-profile/use-patient-video-call';

import PatientFile from '../patient-profile/patient-file';
import EditPatient from '../patient-profile/patient-edit';
import PatientHistory from '../patient-profile/patient-hy';
import PatientUpload from '../patient-profile/patient-upload';
import PatientFinancial from '../patient-profile/patient-financial';
import PatientCheckList from '../patient-profile/patient-checklist';
import PatientRadiology from '../patient-profile/patient-radiology';
import AppointmentsHistory from '../patient-profile/appoint-history';
import PatientSickLeaves from '../patient-profile/patient-sick-leave';
import PatientInstructions from '../patient-profile/patient-instructions';
import PatientPrescriptions from '../patient-profile/patient-prescriptions';
import PatientCommunication from '../patient-profile/patient-communication';
import PatientMedicalReports from '../patient-profile/patient-medical-reports';
import PatientMedicalAnalyses from '../patient-profile/patient_medical_analyses';

// ----------------------------------------------------------------------

// The endpoint takes populate as keys and resolves each to a whitelisted spec,
// so this is a plain list rather than a mongoose populate graph.
const POPULATE =
  'patient drug_allergies drugs_prescriptions diseases surgeries medicines eating_diet insurance nationality country city work_groups';

export default function PatientProfile() {
  const { id } = useParams();
  const { t } = useTranslate();

  const { usPatientData, loading, refetch } = useGetOneUSPatient(id, { populate: POPULATE });

  const patientData = useMemo(() => mergeUsPatient(usPatientData), [usPatientData]);

  const [guestCallOpen, setGuestCallOpen] = useState(false);
  const { isPatientOnline, isStarting, handleCall, canCall, canInvite } = usePatientVideoCall({
    usPatientData,
    patientData,
  });

  // The banner's Online/Offline label follows the live status, like the call button beside it.
  const bannerPatient = useMemo(
    () =>
      patientData?.patient?._id
        ? { ...patientData, patient: { ...patientData.patient, online: isPatientOnline } }
        : patientData,
    [patientData, isPatientOnline]
  );

  // Grouped so a doctor scans by intent: what they read to decide, what they
  // produce for the patient, then everything administrative.
  const pinned = useMemo(
    () => [{ value: 'overview', label: t('Overview'), icon: 'solar:widget-5-bold-duotone' }],
    [t]
  );

  const sections = useMemo(
    () => [
      {
        key: 'clinical',
        label: t('Clinical'),
        items: [
          { value: 'history', label: t('Visit History'), icon: 'solar:history-bold-duotone' },
          { value: 'visits', label: t('Visits'), icon: 'solar:door-bold-duotone' },
          { value: 'file', label: t('File'), icon: 'solar:folder-with-files-bold-duotone' },
          {
            value: 'medical_reports',
            label: t('Medical Reports'),
            icon: 'solar:document-medicine-bold-duotone',
          },
          { value: 'prescriptions', label: t('Prescriptions'), icon: 'solar:pills-bold-duotone' },
          {
            value: 'medical_analysis',
            label: t('Lab Results'),
            icon: 'solar:test-tube-bold-duotone',
          },
          { value: 'lab_orders', label: t('Lab Orders'), icon: 'solar:test-tube-minimalistic-bold-duotone' },
          { value: 'radiology', label: t('Radiology'), icon: 'solar:bone-bold-duotone' },
        ],
      },
      {
        key: 'patient_care',
        label: t('Patient Care'),
        items: [
          { value: 'sick_leave', label: t('Sick Leave'), icon: 'solar:bed-bold-duotone' },
          {
            value: 'instructions',
            label: t('Patient Instructions'),
            icon: 'solar:clipboard-text-bold-duotone',
          },
          {
            value: 'checklist',
            label: t('Questionnaires'),
            icon: 'solar:checklist-minimalistic-bold-duotone',
            tooltip: t('Questions and assessments to evaluate the patient'),
          },
          {
            value: 'communication',
            label: t('Patient Communication'),
            icon: 'solar:chat-round-dots-bold-duotone',
          },
        ],
      },
      {
        key: 'administration',
        label: t('Administration'),
        items: [
          { value: 'appointments', label: t('Appointments'), icon: 'solar:calendar-bold-duotone' },
          {
            value: 'financial',
            label: t('Financial Information'),
            icon: 'solar:wallet-money-bold-duotone',
          },
          { value: 'upload', label: t('Upload Files'), icon: 'solar:upload-bold-duotone' },
        ],
      },
    ],
    [t]
  );

  const validSections = useMemo(
    () => [...pinned, ...sections.flatMap((one) => one.items)].map((one) => one.value).concat('edit'),
    [pinned, sections]
  );

  // Opens on the overview, same as the unit-service profile. Visit History is
  // the first item under Clinical if that is what you want instead.
  const [section, setSection] = useProfileSection(validSections);

  const renderSection = () => {
    switch (section) {
      case 'overview':
        return (
          <PatientOverview patient={patientData} uspId={id} onNavigate={setSection} />
        );
      case 'visits':
        return <PatientVisits patient={usPatientData} />;
      case 'history':
        return <PatientHistory patient={usPatientData} />;
      case 'file':
        return <PatientFile patient={usPatientData} />;
      case 'medical_reports':
        return <PatientMedicalReports patient={usPatientData} />;
      case 'prescriptions':
        return <PatientPrescriptions patient={usPatientData} />;
      case 'medical_analysis':
        return <PatientMedicalAnalyses patient={usPatientData} />;
      case 'lab_orders':
        return (
          <PatientLabOrders
            uspId={id}
            patientName={patientData?.name_english || patientData?.name_arabic || ''}
          />
        );
      case 'radiology':
        return <PatientRadiology patient={usPatientData} />;
      case 'sick_leave':
        return <PatientSickLeaves patient={usPatientData} />;
      case 'instructions':
        return <PatientInstructions patient={usPatientData} />;
      case 'checklist':
        return <PatientCheckList patient={usPatientData} />;
      case 'communication':
        return <PatientCommunication patient={usPatientData} />;
      case 'appointments':
        return <AppointmentsHistory patient={usPatientData} />;
      case 'financial':
        return <PatientFinancial patient={usPatientData} />;
      case 'upload':
        return <PatientUpload patient={usPatientData} />;
      case 'edit':
        return <EditPatient patient={usPatientData} onSaved={refetch} />;
      default:
        return null;
    }
  };

  // Patient Information sits beside Call rather than in the rail: it is the
  // record's own identity, not one of the clinical sections filed under it.
  const bannerActions = (
    <>
      {canCall && (
        <Tooltip
          title={isPatientOnline ? '' : t('The patient is offline, you can call when they are online')}
        >
          {/* A disabled button gets no hover, so the tooltip needs an element around it. */}
          <span>
            <LoadingButton
              sx={{ minWidth: 140 }}
              variant="contained"
              color="success"
              loading={isStarting}
              loadingPosition="start"
              onClick={handleCall}
              disabled={!isPatientOnline}
              startIcon={<Iconify icon="solar:videocamera-bold" />}
            >
              {t('Video call')}
            </LoadingButton>
          </span>
        </Tooltip>
      )}

      {canInvite && (
        <Button
          sx={{ minWidth: 140 }}
          variant="contained"
          color="success"
          onClick={() => setGuestCallOpen(true)}
          startIcon={<Iconify icon="solar:videocamera-bold" />}
        >
          {t('Video call')}
        </Button>
      )}

      <Button
        variant={section === 'edit' ? 'contained' : 'outlined'}
        color="inherit"
        onClick={() => setSection('edit')}
        startIcon={<Iconify icon="solar:user-id-bold-duotone" />}
      >
        {t('Patient Information')}
      </Button>
    </>
  );

  return (
    <PatientProfileShell
      patient={bannerPatient}
      loading={loading}
      bannerActions={bannerActions}
      backTo={paths.employee.patients.all}
      pinned={pinned}
      sections={sections}
      section={section}
      onChangeSection={setSection}
    >
      {renderSection()}

      {canInvite && (
        <GuestCallDialog
          open={guestCallOpen}
          onClose={() => setGuestCallOpen(false)}
          patientId={usPatientData?._id}
          defaultMobile={patientData?.mobile_num1 || patientData?.mobile_num2 || ''}
        />
      )}
    </PatientProfileShell>
  );
}
