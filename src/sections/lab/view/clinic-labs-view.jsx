import { useState } from 'react';

import { LoadingButton } from '@mui/lab';
import { Card, Stack, Container, Typography, CircularProgress } from '@mui/material';

import { useTranslate } from 'src/locales';
import { labApi, useClinicLabs, labErrorMessage } from 'src/api/lab';

import Label from 'src/components/label';
import { useSnackbar } from 'src/components/snackbar';
import EmptyContent from 'src/components/empty-content';

import { useLabNames } from '../lab-utils';

// ----------------------------------------------------------------------
// Clinic admin: choose which verified partner labs the clinic's doctors may send orders to.
// Revoking stops new orders only; existing orders and their results stay.

export default function ClinicLabsView() {
  const { t } = useTranslate();
  const { isAr, name } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();
  const { data, isLoading, refetch } = useClinicLabs();
  const [busy, setBusy] = useState('');

  const toggle = async (lab, on) => {
    setBusy(lab._id);
    try {
      if (on) await labApi.enableClinicLab(lab._id, lab.channels_available || ['internal']);
      else await labApi.revokeClinicLab(lab._id);
      enqueueSnackbar(on ? t('Lab enabled for this clinic') : t('Lab disabled for this clinic'));
      refetch();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
    } finally {
      setBusy('');
    }
  };

  const labs = data || [];

  return (
    <Container maxWidth="lg">
      <Typography variant="h4">{t('Partner labs')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {t('Doctors in this clinic can send lab orders only to the labs enabled here.')}
      </Typography>

      {isLoading && (
        <Stack alignItems="center" sx={{ py: 6 }}>
          <CircularProgress size={28} />
        </Stack>
      )}
      {!isLoading && !labs.length && <EmptyContent filled title={t('No verified labs yet')} sx={{ py: 8 }} />}

      <Stack spacing={2}>
        {labs.map((lab) => {
          const active = lab.link?.status === 'active';
          return (
            <Card key={lab._id} sx={{ p: 2.5 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
                <Stack sx={{ flexGrow: 1, minWidth: 0 }} spacing={0.5}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="subtitle1">{name(lab)}</Typography>
                    {active ? (
                      <Label color="success">{t('Enabled')}</Label>
                    ) : (
                      lab.link?.status === 'revoked' && <Label color="default">{t('Disabled')}</Label>
                    )}
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {[lab.contact_person, lab.address].filter(Boolean).join(' · ')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" dir="ltr" sx={{ textAlign: 'start', textTransform: 'none' }}>
                    {[lab.phone, lab.email].filter(Boolean).join(' · ')}
                  </Typography>
                </Stack>
                <LoadingButton
                  variant={active ? 'outlined' : 'contained'}
                  color={active ? 'error' : 'primary'}
                  loading={busy === lab._id}
                  onClick={() => toggle(lab, !active)}
                >
                  {active ? t('Disable') : t('Enable')}
                </LoadingButton>
              </Stack>
            </Card>
          );
        })}
      </Stack>
    </Container>
  );
}
