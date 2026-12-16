import { useState } from 'react';
import PropTypes from 'prop-types';

import { LoadingButton } from '@mui/lab';
import { Box, Grid, Stack, Alert, Button, Container, Typography, CircularProgress } from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { fDate, fDateTime } from 'src/utils/format-time';

import { useTranslate } from 'src/locales';
import { labApi, useLabOrder, useLabTimeline, labErrorMessage } from 'src/api/lab';

import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';
import EmptyContent from 'src/components/empty-content';
import { InfoRow, PanelCard } from 'src/components/panel-card';

import ResultEntry from './result-entry';
import { useLabNames } from './lab-utils';
import ReasonDialog from './reason-dialog';
import ReportsPanel from './reports-panel';
import MessagesPanel from './messages-panel';
import TimelinePanel from './timeline-panel';
import DocumentsPanel from './documents-panel';
import LabStatusLabel, { PriorityLabel } from './lab-status-label';

// ----------------------------------------------------------------------
// One lab order, for whichever party opens it (clinic / lab / patient). The API decides the party
// and strips what that party may not see; this screen only chooses which actions to offer.

const LAB_WORKING = ['accepted', 'in_progress', 'results_ready', 'completed'];

export default function LabOrderDetails({ id, backHref }) {
  const { t } = useTranslate();
  const { isAr, name, itemName } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();
  const { data, isLoading, error, refetch } = useLabOrder(id);
  const { refetch: refetchTimeline } = useLabTimeline(id);
  const [busy, setBusy] = useState('');
  const [dialog, setDialog] = useState(''); // 'cancel' | 'decline'

  const refresh = () => {
    refetch();
    refetchTimeline();
  };

  const run = async (key, fn, success) => {
    setBusy(key);
    try {
      await fn();
      if (success) enqueueSnackbar(success);
      refresh();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
      throw err;
    } finally {
      setBusy('');
    }
  };

  if (isLoading) {
    return (
      <Stack alignItems="center" sx={{ py: 10 }}>
        <CircularProgress />
      </Stack>
    );
  }
  if (error || !data?.order) {
    return <EmptyContent filled title={t('Order not found')} sx={{ py: 10 }} />;
  }

  const { party, lab_role: labRole, order, reports = [], documents = [] } = data;
  const hasPatientAccount = !!order.patient;
  const patient = order.unit_service_patient || {};
  const draft = reports.find((r) => r.status === 'draft' && r.source_role === 'lab');
  const hasVerified = reports.some((r) => r.status === 'verified' && r.source_role === 'lab');
  const showEntry = party === 'lab' && LAB_WORKING.includes(order.status) && (draft || !hasVerified);
  const canUpload =
    order.status !== 'cancelled' && (party !== 'lab' || LAB_WORKING.includes(order.status));

  const actions = (
    <Stack direction="row" spacing={1} flexWrap="wrap">
      {party === 'clinic' && ['requested', 'accepted'].includes(order.status) && (
        <Button color="error" variant="outlined" onClick={() => setDialog('cancel')}>
          {t('Cancel order')}
        </Button>
      )}
      {party === 'clinic' && ['results_ready', 'in_progress'].includes(order.status) && (
        <LoadingButton
          variant="contained"
          loading={busy === 'complete'}
          onClick={() => run('complete', () => labApi.completeOrder(order._id), t('Marked as reviewed')).catch(() => {})}
          startIcon={<Iconify icon="solar:check-circle-bold" />}
        >
          {t('Mark results as reviewed')}
        </LoadingButton>
      )}
      {party === 'lab' && order.status === 'requested' && order.lab_decision?.status === 'pending' && (
        <>
          <Button color="error" variant="outlined" onClick={() => setDialog('decline')}>
            {t('Decline')}
          </Button>
          <LoadingButton
            variant="contained"
            color="success"
            loading={busy === 'accept'}
            onClick={() => run('accept', () => labApi.decide(order._id, 'accepted'), t('Order accepted')).catch(() => {})}
          >
            {t('Accept order')}
          </LoadingButton>
        </>
      )}
    </Stack>
  );

  return (
    <Container maxWidth="xl">
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.5} sx={{ mb: 3 }}>
        {backHref && (
          <Button component={RouterLink} href={backHref} color="inherit" startIcon={<Iconify icon={isAr ? 'eva:arrow-ios-forward-fill' : 'eva:arrow-ios-back-fill'} />}>
            {t('Back')}
          </Button>
        )}
        <Typography variant="h5" dir="ltr">
          {order.code ? `#${order.code}` : t('Lab order')}
        </Typography>
        <LabStatusLabel status={order.status} />
        <PriorityLabel priority={order.priority} />
        <Box sx={{ flexGrow: 1 }} />
        {actions}
      </Stack>

      {order.status === 'declined' && order.lab_decision?.reason && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {t('The lab declined this order')}: {order.lab_decision.reason}
        </Alert>
      )}
      {order.status === 'cancelled' && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t('This order was cancelled')}
          {order.cancelled_reason ? `: ${order.cancelled_reason}` : ''}
        </Alert>
      )}
      {party === 'lab' && labRole !== 'verifier' && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t('You can enter results. A lab verifier must verify them.')}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Stack spacing={3}>
            <PanelCard icon="solar:clipboard-text-bold-duotone" title={t('Order')}>
              <InfoRow label={t('Created')} value={fDateTime(order.created_at)} />
              {party !== 'patient' && <InfoRow label={t('Patient')} value={name(patient)} />}
              {party === 'clinic' && <InfoRow label={t('Mobile')} value={patient.mobile_num1} dir="ltr" />}
              {party !== 'patient' && patient.birth_date && (
                <InfoRow label={t('Birth date')} value={fDate(patient.birth_date)} />
              )}
              {party !== 'patient' && patient.gender && <InfoRow label={t('Gender')} value={t(patient.gender)} />}
              <InfoRow label={t('Clinic')} value={name(order.unit_service)} />
              <InfoRow label={t('Doctor')} value={name(order.employee)} />
              <InfoRow label={t('Lab')} value={order.lab_partner ? name(order.lab_partner) : t('No partner lab')} />
              {party !== 'patient' && order.lab_partner?.phone && (
                <InfoRow label={t('Lab phone')} value={order.lab_partner.phone} dir="ltr" />
              )}
              {order.doctor_notes && (
                <Box sx={{ pt: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    {t('Doctor notes')}
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {order.doctor_notes}
                  </Typography>
                </Box>
              )}
            </PanelCard>

            <PanelCard icon="solar:test-tube-bold-duotone" title={`${t('Tests')} (${order.items?.length || 0})`}>
              <Stack spacing={1}>
                {(order.items || []).map((item) => (
                  <Stack key={item._id} direction="row" alignItems="center" spacing={1}>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ textDecoration: item.status === 'cancelled' ? 'line-through' : 'none' }}>
                        {itemName(item)}
                      </Typography>
                      {item.code_snapshot && (
                        <Typography variant="caption" color="text.secondary" dir="ltr">
                          {item.code_snapshot}
                        </Typography>
                      )}
                    </Box>
                    {item.status && item.status !== 'requested' && <LabStatusLabel status={item.status} />}
                  </Stack>
                ))}
              </Stack>
            </PanelCard>

            <TimelinePanel orderId={order._id} />
          </Stack>
        </Grid>

        <Grid item xs={12} md={8}>
          <Stack spacing={3}>
            {showEntry && <ResultEntry order={order} draft={draft} onSaved={refresh} />}
            <ReportsPanel
              party={party}
              labRole={labRole}
              order={order}
              reports={reports}
              hasPatientAccount={hasPatientAccount}
              onChanged={refresh}
            />
            <DocumentsPanel
              party={party}
              order={order}
              documents={documents}
              canUpload={canUpload}
              hasPatientAccount={hasPatientAccount}
              onChanged={refresh}
            />
            <MessagesPanel party={party} order={order} hasPatientAccount={hasPatientAccount} onSent={refetchTimeline} />
          </Stack>
        </Grid>
      </Grid>

      <ReasonDialog
        open={dialog === 'cancel'}
        onClose={() => setDialog('')}
        title={t('Cancel order')}
        description={t('The lab and the patient will be told the order was cancelled.')}
        confirmLabel={t('Cancel order')}
        onConfirm={(reason) => run('cancel', () => labApi.cancelOrder(order._id, reason), t('Order cancelled'))}
      />
      <ReasonDialog
        open={dialog === 'decline'}
        onClose={() => setDialog('')}
        required
        title={t('Decline order')}
        description={t('The clinic will see your reason.')}
        confirmLabel={t('Decline')}
        onConfirm={(reason) => run('decline', () => labApi.decide(order._id, 'declined', reason), t('Order declined'))}
      />
    </Container>
  );
}

LabOrderDetails.propTypes = {
  id: PropTypes.string,
  backHref: PropTypes.string,
};
