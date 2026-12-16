import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useParams, useNavigate } from 'react-router-dom';

import { LoadingButton } from '@mui/lab';
import { Card, Alert, Stack, TextField, Typography } from '@mui/material';

import axiosInstance, { endpoints } from 'src/utils/axios';

import { useTranslate } from 'src/locales';

import Iconify from 'src/components/iconify';

// ----------------------------------------------------------------------
// Public page a patient without a Hakeemna account opens from the WhatsApp message: they type the
// access code from the same message and go straight into the call.

export default function JoinCallPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslate();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosInstance.post(endpoints.videoCalls.join, { token, code });
      navigate(
        `/call?${new URLSearchParams({
          roomUrl: data.roomUrl,
          token: data.token,
          userName: data.patientName || t('Patient'),
          uniqueRoom: data.uniqueRoom,
          role: 'patient',
          guest: '1',
          with: data.doctorName || '',
        })}`,
        { replace: true }
      );
    } catch (err) {
      // src/utils/axios rejects with the response body (or a fallback string)
      const attemptsLeft = err?.attemptsLeft;
      if (attemptsLeft > 0) {
        setError(`${t('Wrong access code')} (${t('attempts left')}: ${attemptsLeft})`);
      } else if (attemptsLeft === 0 || err?.message?.startsWith?.('Too many')) {
        setError(t('Too many wrong codes. Ask the doctor to send a new link.'));
      } else if (typeof err === 'string') {
        setError(t('check internet connection'));
      } else {
        setError(t('This link is invalid or has expired'));
      }
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{t('Hakeemna video call')}</title>
      </Helmet>

      <Stack alignItems="center" justifyContent="center" sx={{ minHeight: '100vh', p: 2 }}>
        <Card component="form" onSubmit={handleSubmit} sx={{ p: 4, width: 1, maxWidth: 400 }}>
          <Stack spacing={3} alignItems="center" textAlign="center">
            <Iconify icon="solar:videocamera-record-bold" width={56} sx={{ color: 'primary.main' }} />
            <Typography variant="h5">{t('Hakeemna video call')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t('Enter the access code from your WhatsApp message to join the call.')}
            </Typography>

            <TextField
              autoFocus
              fullWidth
              label={t('Access code')}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputProps={{
                dir: 'ltr',
                inputMode: 'numeric',
                autoComplete: 'one-time-code',
                style: { textAlign: 'center', letterSpacing: 8, fontSize: 22, fontWeight: 600 },
              }}
            />

            {error && (
              <Alert severity="error" sx={{ width: 1, textAlign: 'start' }}>
                {error}
              </Alert>
            )}

            <LoadingButton
              type="submit"
              size="large"
              fullWidth
              variant="contained"
              color="success"
              loading={loading}
              disabled={code.length !== 6}
              startIcon={<Iconify icon="solar:videocamera-bold" />}
            >
              {t('Join the call')}
            </LoadingButton>
          </Stack>
        </Card>
      </Stack>
    </>
  );
}
