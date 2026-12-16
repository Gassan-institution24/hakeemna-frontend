import { useState } from 'react';
import PropTypes from 'prop-types';

import { LoadingButton } from '@mui/lab';
import {
  Grid,
  Table,
  Stack,
  Alert,
  Button,
  MenuItem,
  TableRow,
  Container,
  TableBody,
  TableCell,
  TableHead,
  TextField,
  Typography,
  TableContainer,
  CircularProgress,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useTranslate } from 'src/locales';
import { labApi, useLabPartner, labErrorMessage, useLabPartnerUsers } from 'src/api/lab';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import { PanelCard } from 'src/components/panel-card';
import { useSnackbar } from 'src/components/snackbar';

import { useLabNames } from '../lab-utils';
import LabPartnerForm from './lab-partner-form';
import { PARTNER_STATUS } from './lab-partners-view';

// ----------------------------------------------------------------------
// Superadmin: edit a partner lab and manage its portal accounts. New accounts have no password;
// on first sign-in the person sets one (same flow as new clinic staff).

export default function LabPartnerDetailsView({ id }) {
  const { t } = useTranslate();
  const { isAr, name } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();
  const { data: partner, isLoading, refetch } = useLabPartner(id);
  const users = useLabPartnerUsers(id);
  const [email, setEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [labRole, setLabRole] = useState('operator');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState('');

  if (isLoading) {
    return (
      <Stack alignItems="center" sx={{ py: 10 }}>
        <CircularProgress />
      </Stack>
    );
  }
  if (!partner) return null;

  const addUser = async (e) => {
    e.preventDefault();
    setAdding(true);
    try {
      await labApi.createPartnerUser(id, { email, userName, lab_role: labRole });
      enqueueSnackbar(t('Account created. The person sets a password on first sign-in.'));
      setEmail('');
      setUserName('');
      users.refetch();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
    } finally {
      setAdding(false);
    }
  };

  const updateUser = async (user, body) => {
    setBusy(user._id);
    try {
      await labApi.updatePartnerUser(id, user._id, body);
      users.refetch();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
    } finally {
      setBusy('');
    }
  };

  return (
    <Container maxWidth="xl">
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 3 }}>
        <Button
          component={RouterLink}
          href={paths.lab.partners}
          color="inherit"
          startIcon={<Iconify icon={isAr ? 'eva:arrow-ios-forward-fill' : 'eva:arrow-ios-back-fill'} />}
        >
          {t('Back')}
        </Button>
        <Typography variant="h4">{name(partner)}</Typography>
        <Label color={PARTNER_STATUS[partner.status]?.color}>{t(PARTNER_STATUS[partner.status]?.label || partner.status)}</Label>
      </Stack>

      <Grid container spacing={3}>
        <Grid item xs={12} md={7}>
          <PanelCard icon="solar:test-tube-bold-duotone" title={t('Lab details')}>
            <LabPartnerForm
              partner={partner}
              showStatus
              submitLabel={t('Save')}
              onSubmit={async (body) => {
                await labApi.updatePartner(id, body);
                enqueueSnackbar(t('Saved'));
                refetch();
              }}
            />
          </PanelCard>
        </Grid>

        <Grid item xs={12} md={5}>
          <PanelCard icon="solar:users-group-rounded-bold-duotone" title={t('Portal accounts')}>
            {partner.status !== 'verified' && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                {t('These accounts cannot see any orders until the lab is verified.')}
              </Alert>
            )}
            <Stack component="form" spacing={1.5} onSubmit={addUser} sx={{ mb: 2 }}>
              <TextField
                size="small"
                required
                type="email"
                label={t('Email')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                inputProps={{ dir: 'ltr', style: { textTransform: 'none' } }}
              />
              <TextField size="small" label={t('Name')} value={userName} onChange={(e) => setUserName(e.target.value)} />
              <TextField select size="small" label={t('Role')} value={labRole} onChange={(e) => setLabRole(e.target.value)}>
                <MenuItem value="operator">{t('Operator (enters results)')}</MenuItem>
                <MenuItem value="verifier">{t('Verifier (enters and verifies results)')}</MenuItem>
              </TextField>
              <LoadingButton type="submit" variant="contained" loading={adding} disabled={!email.trim()}>
                {t('Add account')}
              </LoadingButton>
            </Stack>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>{t('Account')}</TableCell>
                    <TableCell>{t('Role')}</TableCell>
                    <TableCell>{t('Status')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(users.data || []).map((u) => (
                    <TableRow key={u._id}>
                      <TableCell>
                        <Typography variant="body2">{u.userName}</Typography>
                        <Typography variant="caption" color="text.secondary" dir="ltr" sx={{ textTransform: 'none' }}>
                          {u.email}
                        </Typography>
                        {u.password_pending && (
                          <Typography variant="caption" color="warning.main" component="div">
                            {t('Has not set a password yet')}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <TextField
                          select
                          size="small"
                          variant="standard"
                          value={u.lab_role || 'operator'}
                          disabled={busy === u._id}
                          onChange={(e) => updateUser(u, { lab_role: e.target.value })}
                        >
                          <MenuItem value="operator">{t('Operator')}</MenuItem>
                          <MenuItem value="verifier">{t('Verifier')}</MenuItem>
                        </TextField>
                      </TableCell>
                      <TableCell>
                        <TextField
                          select
                          size="small"
                          variant="standard"
                          value={u.status === 'inactive' ? 'inactive' : 'active'}
                          disabled={busy === u._id}
                          onChange={(e) => updateUser(u, { status: e.target.value })}
                        >
                          <MenuItem value="active">{t('Active')}</MenuItem>
                          <MenuItem value="inactive">{t('Inactive')}</MenuItem>
                        </TextField>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </PanelCard>
        </Grid>
      </Grid>
    </Container>
  );
}

LabPartnerDetailsView.propTypes = { id: PropTypes.string };
