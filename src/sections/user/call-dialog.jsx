import io from 'socket.io-client';
import PropTypes from 'prop-types';
import { useRef, useState, useEffect } from 'react';

import Stack from '@mui/material/Stack';
import Dialog from '@mui/material/Dialog';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';

import { usePathname } from 'src/routes/hooks';

import appSocket from 'src/socket';
import { useTranslate } from 'src/locales';
import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';
import CallAvatar, { callBackground } from 'src/components/video-call/call-avatar';
import { useRingtone, INCOMING_RINGTONE } from 'src/components/video-call/use-ringtone';

// ----------------------------------------------------------------------
// Rings when a doctor calls the signed-in patient. Mounted once for the whole site (app.jsx), so
// the call is seen and heard on any page, not only inside the patient dashboard.

// The caller gives up after 45s. This is only a safety net in case that message never arrives.
const MAX_RING_MS = 60 * 1000;

function CallButton({ label, icon, color, onClick }) {
  return (
    <Stack alignItems="center" spacing={1}>
      <ButtonBase
        aria-label={label}
        onClick={onClick}
        sx={{
          width: 68,
          height: 68,
          borderRadius: '50%',
          color: 'common.white',
          bgcolor: `${color}.main`,
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          transition: 'transform 0.15s',
          '&:hover': { transform: 'scale(1.06)' },
          '&.Mui-focusVisible': { outline: '3px solid #fff', outlineOffset: 3 },
        }}
      >
        <Iconify icon={icon} width={30} />
      </ButtonBase>
      <Typography variant="subtitle2" sx={{ color: 'common.white', textTransform: 'capitalize' }}>
        {label}
      </Typography>
    </Stack>
  );
}

CallButton.propTypes = {
  label: PropTypes.string,
  icon: PropTypes.string,
  color: PropTypes.string,
  onClick: PropTypes.func,
};

export default function CallDialog() {
  const { t } = useTranslate();
  const { user } = useAuthContext();
  const pathname = usePathname();

  // { callerName, callerSocket, roomUrl, room } while the phone rings, otherwise null
  const [call, setCall] = useState(null);
  const socketRef = useRef(null);

  // A patient already inside a call is not rung on that page.
  const listening = user?.role === 'patient' && !!user?._id && pathname !== '/call';
  const userId = user?._id;

  useEffect(() => {
    if (!listening) return undefined;

    const socket = io(process.env.REACT_APP_API_URL);
    socketRef.current = socket;

    // On every connect, not just the first: after a lost connection the server has forgotten us,
    // and calls would silently stop arriving.
    socket.on('connect', () => socket.emit('register-user', { userId }));

    socket.on('callUser', (data) => {
      if (!data?.roomUrl) return;
      setCall({
        callerName: data.userName || '',
        callerSocket: data.from,
        roomUrl: data.roomUrl,
        room: data.uniqueRoom,
      });
    });

    // The doctor hung up, or the call was answered on another page.
    const stop = ({ roomId }) => setCall((prev) => (prev?.room === roomId ? null : prev));
    socket.on('call-canceled', stop);
    socket.on('call-ended', stop);

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setCall(null);
    };
  }, [listening, userId]);

  // Inside the dashboard the account menu reports the patient as online. The public pages have no
  // such menu, and the doctor can only call someone who is online, so it is reported from here.
  const onPublicPage = listening && !pathname.startsWith('/dashboard');
  useEffect(() => {
    if (!onPublicPage) return undefined;
    const report = () => appSocket.emit('sendUser', user);
    // Leaving the dashboard reports "offline"; wait so this one is not overtaken by it.
    const timer = setTimeout(report, 1500);
    appSocket.on('connect', report);
    return () => {
      clearTimeout(timer);
      appSocket.off('connect', report);
    };
  }, [onPublicPage, user]);

  const { blocked } = useRingtone(INCOMING_RINGTONE, !!call);

  // For a tab in the background or a phone in a pocket: flash the tab title and vibrate.
  useEffect(() => {
    if (!call) return undefined;

    const originalTitle = document.title;
    const callTitle = `📞 ${t('Incoming video call')}`;
    let on = false;
    const attract = () => {
      on = !on;
      document.title = on ? callTitle : originalTitle;
      if (on) navigator.vibrate?.([400, 200, 400]);
    };
    attract();
    const timer = setInterval(attract, 1200);
    const giveUp = setTimeout(() => setCall(null), MAX_RING_MS);

    return () => {
      clearInterval(timer);
      clearTimeout(giveUp);
      navigator.vibrate?.(0);
      document.title = originalTitle;
    };
  }, [call, t]);

  const answer = (event) => {
    socketRef.current?.emit(event, { to: call.callerSocket, roomId: call.room });
    setCall(null);
  };

  const handleAccept = () => {
    const name = user?.patient?.name_arabic || user?.patient?.name_english || t('patient');
    const url = `/call?${new URLSearchParams({
      roomUrl: call.roomUrl,
      userName: name,
      uniqueRoom: call.room,
      role: 'patient',
      with: call.callerName,
    })}`;
    answer('call-accepted');
    // Same tab if the browser blocks the new one: the call matters more than the page.
    if (!window.open(url, '_blank')) window.location.assign(url);
  };

  return (
    <Dialog
      open={!!call}
      // No onClose: a stray click outside must not decline the doctor's call.
      aria-label={t('Incoming video call')}
      PaperProps={{
        style: callBackground,
        sx: {
          width: 360,
          maxWidth: 'calc(100% - 32px)',
          borderRadius: 4,
          color: 'common.white',
          overflow: 'hidden',
          // The theme gives every Typography a dark colour of its own.
          '& .MuiTypography-root': { color: 'inherit' },
        },
      }}
    >
      <Stack alignItems="center" sx={{ px: 3, pt: 4, pb: 4, textAlign: 'center' }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ opacity: 0.8, mb: 5 }}>
          <Iconify icon="solar:videocamera-record-bold" width={18} />
          <Typography variant="body2">{t('Incoming video call')}</Typography>
        </Stack>

        <CallAvatar name={call?.callerName} ringing />

        <Typography variant="h5" sx={{ mt: 5 }}>
          {call?.callerName || t('Your doctor')}
        </Typography>
        <Typography variant="body2" sx={{ opacity: 0.72, mt: 0.5 }}>
          {t('is calling you on Hakeemna')}
        </Typography>

        {blocked && (
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ mt: 2, px: 1.5, py: 0.75, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)' }}
          >
            <Iconify icon="solar:volume-cross-bold" width={18} />
            <Typography variant="caption">{t('Tap anywhere to turn on the sound')}</Typography>
          </Stack>
        )}

        <Stack direction="row" justifyContent="center" spacing={8} sx={{ mt: 5 }}>
          <CallButton
            label={t('decline')}
            icon="solar:end-call-bold"
            color="error"
            onClick={() => answer('call-rejected')}
          />
          <CallButton
            label={t('accept')}
            icon="solar:videocamera-bold"
            color="success"
            onClick={handleAccept}
          />
        </Stack>
      </Stack>
    </Dialog>
  );
}
