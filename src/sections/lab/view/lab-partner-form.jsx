import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Grid,
  Alert,
  Stack,
  Checkbox,
  MenuItem,
  FormGroup,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';

import { useTranslate } from 'src/locales';

// ----------------------------------------------------------------------
// Superadmin: a partner lab's details. Used for "new" (no status: starts pending) and "edit".

const EMPTY = {
  name_english: '',
  name_arabic: '',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
  status: 'pending',
  channels_available: ['internal'],
};

export default function LabPartnerForm({ partner, onSubmit, submitLabel, showStatus }) {
  const { t } = useTranslate();
  const [values, setValues] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setValues({ ...EMPTY, ...(partner || {}) });
  }, [partner]);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const toggleChannel = (channel) =>
    setValues((v) => ({
      ...v,
      channels_available: v.channels_available.includes(channel)
        ? v.channels_available.filter((c) => c !== channel)
        : [...v.channels_available, channel],
    }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!values.name_english.trim() || !values.name_arabic.trim()) {
      setError(t('English and Arabic names are required'));
      return;
    }
    setSaving(true);
    try {
      const body = {
        name_english: values.name_english,
        name_arabic: values.name_arabic,
        contact_person: values.contact_person,
        phone: values.phone,
        email: values.email,
        address: values.address,
        channels_available: values.channels_available,
      };
      if (showStatus) body.status = values.status;
      await onSubmit(body);
    } catch (err) {
      setError(err?.message || t('Something went wrong'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack component="form" spacing={2} onSubmit={submit} noValidate>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}>
          <TextField fullWidth required label={t('Name in English')} value={values.name_english} onChange={set('name_english')} inputProps={{ dir: 'ltr' }} />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField fullWidth required label={t('Name in Arabic')} value={values.name_arabic} onChange={set('name_arabic')} inputProps={{ dir: 'rtl' }} />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField fullWidth label={t('Contact person')} value={values.contact_person} onChange={set('contact_person')} />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField fullWidth label={t('Phone')} type="tel" value={values.phone} onChange={set('phone')} inputProps={{ dir: 'ltr' }} />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField fullWidth label={t('Email')} type="email" value={values.email} onChange={set('email')} inputProps={{ dir: 'ltr', style: { textTransform: 'none' } }} />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField fullWidth label={t('Address')} value={values.address} onChange={set('address')} />
        </Grid>
        {showStatus && (
          <Grid item xs={12} sm={6}>
            <TextField select fullWidth label={t('Status')} value={values.status} onChange={set('status')}>
              <MenuItem value="pending">{t('Pending')}</MenuItem>
              <MenuItem value="verified">{t('Verified')}</MenuItem>
              <MenuItem value="suspended">{t('Suspended')}</MenuItem>
            </TextField>
          </Grid>
        )}
        <Grid item xs={12} sm={6}>
          <Typography variant="body2" color="text.secondary">
            {t('Channels')}
          </Typography>
          <FormGroup row>
            <FormControlLabel control={<Checkbox checked disabled />} label={t('Hakeemna portal')} />
            <FormControlLabel
              control={<Checkbox checked={values.channels_available.includes('whatsapp')} onChange={() => toggleChannel('whatsapp')} />}
              label={t('WhatsApp')}
            />
          </FormGroup>
        </Grid>
      </Grid>
      {showStatus && (
        <Typography variant="caption" color="text.secondary">
          {t('Only verified labs can receive orders or see them in the lab portal.')}
        </Typography>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" justifyContent="flex-end">
        <LoadingButton type="submit" variant="contained" loading={saving}>
          {submitLabel}
        </LoadingButton>
      </Stack>
    </Stack>
  );
}

LabPartnerForm.propTypes = {
  partner: PropTypes.object,
  onSubmit: PropTypes.func,
  submitLabel: PropTypes.string,
  showStatus: PropTypes.bool,
};
