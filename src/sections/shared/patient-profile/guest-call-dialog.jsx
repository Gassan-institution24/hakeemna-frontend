import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Stack,
  Button,
  Dialog,
  TextField,
  IconButton,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import axiosInstance, { endpoints } from 'src/utils/axios';

import { useTranslate } from 'src/locales';
import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';

// ----------------------------------------------------------------------
// Video call for a patient without a Hakeemna account: there is no account to ring, so they get a
// private link and a code by WhatsApp, and the doctor waits for them in the room.

export default function GuestCallDialog({ open, onClose, patientId, defaultMobile }) {
  const { t } = useTranslate();
  const { user } = useAuthContext();
  const { enqueueSnackbar } = useSnackbar();
  const [mobile, setMobile] = useState(defaultMobile || '');
  const [sending, setSending] = useState(false);
  const [invite, setInvite] = useState(null);

  useEffect(() => {
    if (open) {
      setMobile(defaultMobile || '');
      setInvite(null);
    }
  }, [open, defaultMobile]);

  const handleSend = async () => {
    setSending(true);
    try {
      const { data } = await axiosInstance.post(endpoints.videoCalls.invite, {
        patient: patientId,
        mobile: mobile.trim() || undefined,
      });
      setInvite(data);
    } catch (error) {
      console.error('video call invite failed:', error);
      enqueueSnackbar(t('Could not start the call, please try again'), { variant: 'error' });
    } finally {
      setSending(false);
    }
  };

  const handleJoin = () => {
    const callUrl = `/call?${new URLSearchParams({
      roomUrl: invite.roomUrl,
      token: invite.hostToken,
      userName: user?.employee?.name_arabic || user?.employee?.name_english || t('Doctor'),
      uniqueRoom: invite.uniqueRoom,
      role: 'host',
      with: invite.patientName || '',
    })}`;
    window.open(callUrl, '_blank');
    onClose();
  };

  const copy = (text) => {
    navigator.clipboard?.writeText(text);
    enqueueSnackbar(t('Copied'));
  };

  const copyAll = () =>
    copy(`${invite.link}\n${t('Access code')}: ${invite.code}`);

  return (
    <Dialog open={open} onClose={sending ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Video call')}</DialogTitle>

      <DialogContent>
        {!invite ? (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {t(
                'This patient has no Hakeemna account. A private link and access code will be sent to them on WhatsApp.'
              )}
            </Typography>
            <TextField
              label={t('WhatsApp number')}
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              inputProps={{ dir: 'ltr', inputMode: 'tel' }}
              fullWidth
            />
          </Stack>
        ) : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            {invite.whatsapp?.sent ? (
              <Alert severity="success">{t('The link was sent on WhatsApp')}</Alert>
            ) : (
              <Alert severity="warning">
                {t('WhatsApp could not be sent. Copy the link and code and send them to the patient.')}
              </Alert>
            )}

            <Stack direction="row" alignItems="center" spacing={1}>
              <TextField
                label={t('Link')}
                value={invite.link}
                size="small"
                fullWidth
                InputProps={{ readOnly: true }}
                inputProps={{ dir: 'ltr' }}
              />
              <IconButton onClick={() => copy(invite.link)} aria-label={t('Copy')}>
                <Iconify icon="solar:copy-bold" />
              </IconButton>
            </Stack>

            <Stack direction="row" alignItems="center" spacing={1}>
              <TextField
                label={t('Access code')}
                value={invite.code}
                size="small"
                fullWidth
                InputProps={{ readOnly: true }}
                inputProps={{ dir: 'ltr', style: { letterSpacing: 4, fontWeight: 600 } }}
              />
              <IconButton onClick={() => copy(invite.code)} aria-label={t('Copy')}>
                <Iconify icon="solar:copy-bold" />
              </IconButton>
            </Stack>

            <Button
              size="small"
              color="inherit"
              onClick={copyAll}
              startIcon={<Iconify icon="solar:copy-bold" />}
              sx={{ alignSelf: 'flex-start' }}
            >
              {t('Copy link and code')}
            </Button>
          </Stack>
        )}
      </DialogContent>

      <DialogActions>
        <Button color="inherit" onClick={onClose} disabled={sending}>
          {t(invite ? 'close' : 'Cancel')}
        </Button>
        {!invite ? (
          <LoadingButton
            variant="contained"
            color="success"
            loading={sending}
            onClick={handleSend}
            startIcon={<Iconify icon="logos:whatsapp-icon" />}
          >
            {t('Send link')}
          </LoadingButton>
        ) : (
          <Button
            variant="contained"
            color="success"
            onClick={handleJoin}
            startIcon={<Iconify icon="solar:videocamera-bold" />}
          >
            {t('Join the call')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

GuestCallDialog.propTypes = {
  open: PropTypes.bool,
  onClose: PropTypes.func,
  patientId: PropTypes.string,
  defaultMobile: PropTypes.string,
};
