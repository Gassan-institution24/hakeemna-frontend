import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import { LoadingButton } from '@mui/lab';
import { Box, Tab, Tabs, Stack, TextField, Typography } from '@mui/material';

import { fDateTime } from 'src/utils/format-time';

import { useTranslate } from 'src/locales';
import { labApi, useLabMessages, labErrorMessage } from 'src/api/lab';

import Iconify from 'src/components/iconify';
import { PanelCard } from 'src/components/panel-card';
import { useSnackbar } from 'src/components/snackbar';

import { useLabNames } from './lab-utils';

// ----------------------------------------------------------------------
// Order conversation. Two separate threads: clinic <-> lab and clinic <-> patient. The clinic
// sees both; the lab and the patient only see their own.

const ROLE_LABEL = { doctor: 'Clinic', lab: 'Lab', patient: 'Patient' };
const ME = { clinic: 'doctor', lab: 'lab', patient: 'patient' };

export default function MessagesPanel({ party, order, hasPatientAccount, onSent }) {
  const { t } = useTranslate();
  const { isAr } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();

  const threads = {
    clinic: [
      order.lab_partner && 'clinic_lab',
      hasPatientAccount && 'clinic_patient',
    ].filter(Boolean),
    lab: ['clinic_lab'],
    patient: ['clinic_patient'],
  }[party];

  const [thread, setThread] = useState(threads[0]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const { data, refetch } = useLabMessages(thread ? order._id : null, thread);

  useEffect(() => {
    if (!threads.includes(thread)) setThread(threads[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threads.join()]);

  if (!threads.length) return null;

  const send = async () => {
    if (!body.trim()) return;
    setSending(true);
    try {
      await labApi.postMessage(order._id, thread, body.trim());
      setBody('');
      refetch();
      onSent?.();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
    } finally {
      setSending(false);
    }
  };

  const messages = data?.messages || [];

  return (
    <PanelCard icon="solar:chat-round-dots-bold-duotone" title={t('Messages')}>
      {threads.length > 1 && (
        <Tabs value={thread} onChange={(e, v) => setThread(v)} sx={{ mb: 1 }}>
          <Tab value="clinic_lab" label={t('With the lab')} />
          <Tab value="clinic_patient" label={t('With the patient')} />
        </Tabs>
      )}
      <Stack spacing={1.5} sx={{ py: 1, maxHeight: 360, overflowY: 'auto' }}>
        {!messages.length && (
          <Typography variant="body2" color="text.secondary">
            {t('No messages yet.')}
          </Typography>
        )}
        {messages.map((m) => {
          const mine = m.author_role === ME[party];
          return (
            <Box
              key={m._id}
              sx={{
                alignSelf: mine ? 'flex-end' : 'flex-start',
                maxWidth: '80%',
                px: 1.5,
                py: 1,
                borderRadius: 1.5,
                bgcolor: mine ? 'primary.lighter' : 'background.neutral',
              }}
            >
              <Typography variant="caption" color="text.secondary" component="div">
                {m.author_name || t(ROLE_LABEL[m.author_role])} · {t(ROLE_LABEL[m.author_role])} · {fDateTime(m.created_at)}
              </Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', textTransform: 'none' }}>
                {m.body}
              </Typography>
            </Box>
          );
        })}
      </Stack>
      <Stack direction="row" spacing={1} sx={{ pt: 1 }}>
        <TextField
          size="small"
          fullWidth
          multiline
          maxRows={4}
          placeholder={t('Write a message')}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          inputProps={{ maxLength: 4000 }}
        />
        <LoadingButton variant="contained" loading={sending} onClick={send} disabled={!body.trim()} aria-label={t('Send')}>
          <Iconify icon="iconamoon:send-fill" sx={{ transform: isAr ? 'scaleX(-1)' : 'none' }} />
        </LoadingButton>
      </Stack>
    </PanelCard>
  );
}

MessagesPanel.propTypes = {
  party: PropTypes.string,
  order: PropTypes.object,
  hasPatientAccount: PropTypes.bool,
  onSent: PropTypes.func,
};
