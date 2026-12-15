import io from 'socket.io-client';
import { useRef, useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';

import { Box, Stack, Button, Typography } from '@mui/material';

import { useGetOneUSPatient } from 'src/api';
import { useAuthContext } from 'src/auth/hooks';
import { useLocales, useTranslate } from 'src/locales';

import Iconify from 'src/components/iconify';
import CallAvatar, { callBackground } from 'src/components/video-call/call-avatar';
import { useRingtone, OUTGOING_RINGTONE } from 'src/components/video-call/use-ringtone';

// ----------------------------------------------------------------------
// The doctor's side of a call that has not been answered yet. Rings the patient, plays the
// ringback tone, and moves to /call when they accept.

const NO_ANSWER_MS = 45 * 1000;

export default function VideoCall() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuthContext();
  const { t } = useTranslate();
  const { currentLang } = useLocales();
  const curLangAr = currentLang.value === 'ar';

  const { usPatientData } = useGetOneUSPatient(id, {
    populate: [
      {
        path: 'patient',
        populate: 'drug_allergies drugs_prescriptions diseases surgeries medicines eating_diet',
      },
      { path: 'drug_allergies drugs_prescriptions diseases surgeries medicines eating_diet' },
    ],
  });
  const patientData = usPatientData.patient
    ? { ...usPatientData.patient, ...usPatientData }
    : usPatientData;
  const patientUserId = patientData?.user?._id;

  const roomUrl = searchParams.get('roomUrl');
  const uniqueRoom = searchParams.get('uniqueRoom');

  // calling → ringing (their page is ringing) | accepted | rejected | no_answer
  const [status, setStatus] = useState('calling');
  const inProgress = status === 'calling' || status === 'ringing';
  const inProgressRef = useRef(true);
  inProgressRef.current = inProgress;

  const socketRef = useRef(null);
  const doctorName = curLangAr
    ? user?.employee?.name_arabic || user?.employee?.name_english
    : user?.employee?.name_english || user?.employee?.name_arabic;
  const patientName = curLangAr
    ? patientData?.name_arabic || patientData?.name_english
    : patientData?.name_english || patientData?.name_arabic;

  const { blocked } = useRingtone(OUTGOING_RINGTONE, inProgress && !!patientUserId);

  const ring = useCallback(() => {
    socketRef.current?.emit('callUser', {
      userId: patientUserId,
      userName: doctorName,
      roomUrl,
      uniqueRoom,
    });
  }, [patientUserId, doctorName, roomUrl, uniqueRoom]);
  const ringRef = useRef(ring);
  ringRef.current = ring;

  useEffect(() => {
    if (!uniqueRoom || !patientUserId) return undefined;

    const socket = io(process.env.REACT_APP_API_URL);
    socketRef.current = socket;

    // Also after a dropped connection, as long as the call is still going out.
    socket.on('connect', () => {
      if (inProgressRef.current) ringRef.current();
    });

    socket.on('call-delivery', ({ roomId, ringing }) => {
      if (roomId !== uniqueRoom || !ringing) return;
      setStatus((prev) => (prev === 'calling' ? 'ringing' : prev));
    });

    socket.on('call-accepted', ({ roomId }) => {
      if (roomId !== uniqueRoom) return;
      setStatus('accepted');
      navigate(
        `/call?${new URLSearchParams({
          roomUrl,
          userName: user?.employee?.name_arabic || user?.employee?.name_english || '',
          uniqueRoom,
          role: 'host',
          with: patientData?.name_arabic || patientData?.name_english || '',
        })}`,
        { replace: true }
      );
    });

    socket.on('call-rejected', ({ roomId }) => {
      if (roomId === uniqueRoom) setStatus('rejected');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uniqueRoom, patientUserId]);

  // Give up after a while, and stop the patient's phone ringing.
  useEffect(() => {
    if (!inProgress || !patientUserId) return undefined;
    const timer = setTimeout(() => {
      socketRef.current?.emit('cancel-call', { roomId: uniqueRoom });
      setStatus('no_answer');
    }, NO_ANSWER_MS);
    return () => clearTimeout(timer);
  }, [inProgress, patientUserId, uniqueRoom]);

  const handleCancel = () => {
    socketRef.current?.emit('cancel-call', { roomId: uniqueRoom });
    socketRef.current?.emit('end-call-room', { roomId: uniqueRoom });
    // Give the message a moment to leave before the tab disappears.
    setTimeout(() => window.close(), 150);
  };

  const handleCallAgain = () => {
    setStatus('calling');
    ring();
  };

  const message = {
    calling: `${t('Calling')}…`,
    ringing: `${t('Ringing')}…`,
    accepted: `${t('Connecting')}…`,
    rejected: t('The patient declined the call'),
    no_answer: t('No answer'),
  }[status];

  return (
    <Stack
      alignItems="center"
      justifyContent="center"
      style={callBackground}
      sx={{
        position: 'fixed',
        inset: 0,
        px: 3,
        color: 'common.white',
        textAlign: 'center',
        // The theme gives every Typography a dark colour of its own.
        '& .MuiTypography-root': { color: 'inherit' },
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{ position: 'absolute', top: 32, opacity: 0.8 }}
      >
        <Iconify icon="solar:videocamera-record-bold" width={20} />
        <Typography variant="subtitle2">{t('Hakeemna video call')}</Typography>
      </Stack>

      <CallAvatar
        name={patientName}
        src={patientData?.profile_picture}
        ringing={inProgress}
        size={144}
      />

      <Typography variant="h4" sx={{ mt: 7, minHeight: 40 }}>
        {patientName}
      </Typography>
      <Typography role="status" sx={{ mt: 1, opacity: 0.8 }}>
        {message}
      </Typography>

      <Box sx={{ minHeight: 48, mt: 1.5, maxWidth: 420 }}>
        {status === 'no_answer' && (
          <Typography variant="body2" sx={{ opacity: 0.65 }}>
            {t('The patient did not pick up, you can call again')}
          </Typography>
        )}
        {inProgress && blocked && (
          <Typography variant="body2" sx={{ opacity: 0.65 }}>
            {t('Tap anywhere to turn on the sound')}
          </Typography>
        )}
      </Box>

      <Stack direction="row" spacing={2} sx={{ mt: 4 }}>
        {inProgress && (
          <Button
            size="large"
            color="error"
            variant="contained"
            onClick={handleCancel}
            startIcon={<Iconify icon="solar:end-call-bold" />}
            sx={{ borderRadius: 8, px: 4 }}
          >
            {t('Cancel call')}
          </Button>
        )}
        {(status === 'rejected' || status === 'no_answer') && (
          <>
            <Button
              size="large"
              variant="outlined"
              onClick={() => window.close()}
              sx={{ borderRadius: 8, px: 4, color: 'common.white', borderColor: 'grey.500' }}
            >
              {t('close')}
            </Button>
            <Button
              size="large"
              color="success"
              variant="contained"
              onClick={handleCallAgain}
              startIcon={<Iconify icon="solar:videocamera-bold" />}
              sx={{ borderRadius: 8, px: 4, color: 'common.white' }}
            >
              {t('Call again')}
            </Button>
          </>
        )}
      </Stack>
    </Stack>
  );
}
