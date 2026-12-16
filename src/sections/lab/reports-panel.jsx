import { useState } from 'react';
import PropTypes from 'prop-types';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Stack,
  Table,
  Button,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  TableContainer,
} from '@mui/material';

import { fDateTime } from 'src/utils/format-time';

import { useTranslate } from 'src/locales';
import { labApi, labErrorMessage } from 'src/api/lab';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import { PanelCard } from 'src/components/panel-card';
import { useSnackbar } from 'src/components/snackbar';

import ReasonDialog from './reason-dialog';
import LabStatusLabel from './lab-status-label';
import { FLAG_COLOR, formatValue, useLabNames } from './lab-utils';

// ----------------------------------------------------------------------
// Structured results, every version. Verified versions are read-only; corrections are new versions.

export default function ReportsPanel({ party, labRole, order, reports, hasPatientAccount, onChanged }) {
  const { t } = useTranslate();
  const { isAr, itemName } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();
  const [busy, setBusy] = useState('');
  const [amending, setAmending] = useState(null);

  const run = async (key, fn, success) => {
    setBusy(key);
    try {
      await fn();
      if (success) enqueueSnackbar(success);
      onChanged();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
      throw err;
    } finally {
      setBusy('');
    }
  };

  const hasDraft = reports.some((r) => r.status === 'draft');
  const itemById = Object.fromEntries((order.items || []).map((i) => [i._id, i]));

  if (!reports.length) {
    return (
      <PanelCard icon="solar:clipboard-list-bold-duotone" title={t('Results')}>
        <Typography variant="body2" color="text.secondary">
          {party === 'patient'
            ? t('Your results will appear here once your doctor shares them.')
            : t('No results yet.')}
        </Typography>
      </PanelCard>
    );
  }

  return (
    <PanelCard icon="solar:clipboard-list-bold-duotone" title={t('Results')}>
      <Stack divider={<Box sx={{ borderTop: '1px dashed', borderColor: 'divider' }} />}>
        {reports.map((report) => {
          const byItem = {};
          report.observations.forEach((obs) => {
            (byItem[obs.item] = byItem[obs.item] || []).push(obs);
          });
          return (
            <Box key={report._id} sx={{ py: 2, opacity: report.status === 'superseded' ? 0.6 : 1 }}>
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
                <Typography variant="subtitle2">
                  {t('Version')} {report.version}
                </Typography>
                <LabStatusLabel kind="report" status={report.status} />
                {report.released_to_patient && party !== 'patient' && (
                  <Label color="info">{t('Shared with patient')}</Label>
                )}
                <Box sx={{ flexGrow: 1 }} />
                {report.verified_at && (
                  <Typography variant="caption" color="text.secondary">
                    {t('Verified')} {fDateTime(report.verified_at)}
                    {report.verified_by?.userName ? ` · ${report.verified_by.userName}` : ''}
                  </Typography>
                )}

                {party === 'lab' && labRole === 'verifier' && report.status === 'draft' && (
                  <LoadingButton
                    size="small"
                    variant="contained"
                    color="success"
                    loading={busy === `verify-${report._id}`}
                    onClick={() =>
                      run(`verify-${report._id}`, () => labApi.verifyReport(report._id), t('Results verified')).catch(() => {})
                    }
                    startIcon={<Iconify icon="solar:verified-check-bold" />}
                  >
                    {t('Verify')}
                  </LoadingButton>
                )}
                {party === 'lab' && labRole === 'verifier' && report.status === 'verified' && !hasDraft && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setAmending(report)}
                    startIcon={<Iconify icon="solar:pen-bold" />}
                  >
                    {t('Amend')}
                  </Button>
                )}
                {party === 'clinic' && report.status === 'verified' && !report.released_to_patient && hasPatientAccount && (
                  <LoadingButton
                    size="small"
                    variant="outlined"
                    loading={busy === `release-${report._id}`}
                    onClick={() =>
                      run(`release-${report._id}`, () => labApi.releaseReport(report._id), t('Shared with the patient')).catch(() => {})
                    }
                    startIcon={<Iconify icon="solar:share-bold" />}
                  >
                    {t('Share with patient')}
                  </LoadingButton>
                )}
              </Stack>

              {report.amend_reason && (
                <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
                  {t('Correction')}: {report.amend_reason}
                </Typography>
              )}

              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>{t('Test')}</TableCell>
                      <TableCell>{t('Result')}</TableCell>
                      <TableCell>{t('Unit')}</TableCell>
                      <TableCell>{t('Reference range')}</TableCell>
                      <TableCell>{t('Flag')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {Object.entries(byItem).map(([itemId, list]) => [
                      <TableRow key={`${itemId}-h`}>
                        <TableCell colSpan={5} sx={{ bgcolor: 'background.neutral', fontWeight: 600 }}>
                          {itemName(itemById[itemId])}
                        </TableCell>
                      </TableRow>,
                      ...list.map((obs) => (
                        <TableRow key={obs._id}>
                          <TableCell>
                            {obs.name}
                            {obs.note && (
                              <Typography variant="caption" color="text.secondary" component="div">
                                {obs.note}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell dir="ltr" sx={{ fontWeight: 600 }}>
                            {formatValue(obs)}
                          </TableCell>
                          <TableCell dir="ltr">{obs.unit}</TableCell>
                          <TableCell dir="ltr">{obs.reference_range}</TableCell>
                          <TableCell>
                            {obs.flag && <Label color={FLAG_COLOR[obs.flag] || 'default'}>{t(obs.flag)}</Label>}
                          </TableCell>
                        </TableRow>
                      )),
                    ])}
                  </TableBody>
                </Table>
              </TableContainer>

              {report.conclusion && (
                <Typography variant="body2" sx={{ mt: 1.5, whiteSpace: 'pre-wrap' }}>
                  <strong>{t('Comment')}:</strong> {report.conclusion}
                </Typography>
              )}
            </Box>
          );
        })}
      </Stack>

      <ReasonDialog
        open={!!amending}
        onClose={() => setAmending(null)}
        required
        color="primary"
        title={t('Correct verified results')}
        description={t('A new version is created from these results. The verified version is kept unchanged.')}
        confirmLabel={t('Start correction')}
        onConfirm={(reason) => run('amend', () => labApi.amendReport(amending._id, reason), t('Correction started'))}
      />
    </PanelCard>
  );
}

ReportsPanel.propTypes = {
  party: PropTypes.string,
  labRole: PropTypes.string,
  order: PropTypes.object,
  reports: PropTypes.array,
  hasPatientAccount: PropTypes.bool,
  onChanged: PropTypes.func,
};
