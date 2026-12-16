import { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { useParams, useNavigate } from 'react-router-dom';

import { Card, Stack, Button, Typography, CircularProgress } from '@mui/material';

import axiosInstance, { endpoints } from 'src/utils/axios';

import { useTranslate } from 'src/locales';

import Iconify from 'src/components/iconify';

// ----------------------------------------------------------------------
// Public page a patient without a Hakeemna account opens from the WhatsApp message. The link
// itself is the key: it is checked and the patient goes straight into the call.

export default function JoinCallPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslate();
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    axiosInstance
      .post(endpoints.videoCalls.join, { token })
      .then(({ data }) => {
        if (cancelled) return;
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
      })
      .catch((err) => {
        if (cancelled) return;
        // src/utils/axios rejects with the response body, or a string when there is no response
        setError(
          typeof err === 'string'
            ? t('check internet connection')
            : t('This link is invalid or has expired')
        );
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <>
      <Helmet>
        <title>{t('Hakeemna video call')}</title>
      </Helmet>

      <Stack alignItems="center" justifyContent="center" sx={{ minHeight: '100vh', p: 2 }}>
        <Card sx={{ p: 4, width: 1, maxWidth: 400 }}>
          <Stack spacing={3} alignItems="center" textAlign="center">
            <Iconify
              icon={error ? 'solar:danger-circle-bold' : 'solar:videocamera-record-bold'}
              width={56}
              sx={{ color: error ? 'warning.main' : 'primary.main' }}
            />
            <Typography variant="h5">{t('Hakeemna video call')}</Typography>

            {error ? (
              <>
                <Typography variant="body2" color="text.secondary">
                  {error}
                </Typography>
                <Button variant="outlined" color="inherit" onClick={() => window.location.reload()}>
                  {t('Try again')}
                </Button>
              </>
            ) : (
              <Stack direction="row" spacing={1.5} alignItems="center">
                <CircularProgress size={18} />
                <Typography variant="body2">{t('Connecting')}…</Typography>
              </Stack>
            )}
          </Stack>
        </Card>
      </Stack>
    </>
  );
}
