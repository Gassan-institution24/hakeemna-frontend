import io from 'socket.io-client';
import DailyIframe from '@daily-co/daily-js';
import { useSearchParams } from 'react-router-dom';
import React, { useRef, useState, useEffect } from 'react';

import { Box, Stack, Button, Typography, CircularProgress } from '@mui/material';

import { useTranslate } from 'src/locales';

import Iconify from 'src/components/iconify';

import { callBackground } from './call-avatar';

// ----------------------------------------------------------------------
// The call itself (/call). The video, microphone, camera, screen sharing and chat are Daily's
// ready-made room, coloured to match Hakeemna; around it are our header with the call timer and
// the connecting / ended / failed screens.

const DAILY_THEME = {
  colors: {
    accent: '#3CB099',
    accentText: '#FFFFFF',
    background: '#0F2F2A',
    backgroundAccent: '#17453D',
    baseText: '#FFFFFF',
    border: '#24594F',
    mainAreaBg: '#0A2421',
    mainAreaBgAccent: '#17453D',
    mainAreaText: '#FFFFFF',
    supportiveText: '#A9CFC6',
  },
};

// Daily allows one room per page, and closing one takes a moment. The page can start twice while
// the app is loading, so a new room waits here for the previous one to be gone.
let previousRoomClosed = Promise.resolve();

const pad = (n) => String(n).padStart(2, '0');

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return h ? `${h}:${rest}` : rest;
}

export default function WebRTCComponent() {
  const { t } = useTranslate();
  const [searchParams] = useSearchParams();
  const roomUrl = searchParams.get('roomUrl');
  const userName = searchParams.get('userName');
  const uniqueRoom = searchParams.get('uniqueRoom');
  const role = searchParams.get('role');
  const otherName = searchParams.get('with');
  // Private rooms (patients without an account) need a Daily meeting token to get in.
  const meetingToken = searchParams.get('token');
  // Such a patient has no dashboard to go back to.
  const isGuest = searchParams.get('guest') === '1';
  const valid = !!(roomUrl && userName && uniqueRoom);

  const containerRef = useRef(null);
  // connecting → ready (Daily's own screen is showing) → live → ended, or failed
  const [phase, setPhase] = useState('connecting');
  const [startedAt, setStartedAt] = useState(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!valid || !containerRef.current) return undefined;

    const socket = io(process.env.REACT_APP_API_URL);
    let finished = false;
    let callFrame = null;

    const finish = () => {
      finished = true;
      setPhase('ended');
      // Works only for a tab the site opened itself; otherwise the "ended" screen stays.
      setTimeout(() => window.close(), 1500);
    };

    socket.on('connect', () => socket.emit('get-call-start-time', { roomId: uniqueRoom }));
    socket.on('call-started', ({ roomId, startTime }) => {
      if (roomId === uniqueRoom) setStartedAt(startTime);
    });
    if (role === 'patient') {
      socket.on('doctor-left-call', ({ roomId }) => {
        if (roomId !== uniqueRoom || finished) return;
        callFrame?.destroy();
        finish();
      });
    }

    const fail = (error) => {
      console.error('video call failed:', error);
      if (!finished) setPhase('failed');
    };
    const start = async () => {
      await previousRoomClosed;
      // Left the page (or it started again) while waiting.
      if (finished || !containerRef.current) return;

      callFrame = DailyIframe.createFrame(containerRef.current, {
        iframeStyle: { width: '100%', height: '100%', border: '0' },
        showFullscreenButton: true,
        showLeaveButton: true,
        theme: DAILY_THEME,
        userName,
      });

      callFrame.on('loaded', () => setPhase((prev) => (prev === 'connecting' ? 'ready' : prev)));

      callFrame.on('joined-meeting', () => {
        setPhase('live');
        if (role === 'host') {
          socket.emit('call-started', { roomId: uniqueRoom, startTime: Date.now() });
        }
      });

      callFrame.on('left-meeting', async () => {
        if (finished) return;
        if (role === 'host') {
          // Told first: saving the duration below can be slow or fail, and the patient should not be
          // left alone in the room because of it.
          socket.emit('doctor-left-call', { roomId: uniqueRoom });
          await fetch(`${process.env.REACT_APP_API_URL}/api/video-call`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: uniqueRoom }),
            keepalive: true,
          }).catch(console.error);
        }
        finish();
      });

      callFrame.on('error', fail);
      callFrame
        .join(meetingToken ? { url: roomUrl, token: meetingToken } : { url: roomUrl })
        .catch(fail);
    };
    start().catch(fail);

    return () => {
      finished = true;
      socket.disconnect();
      if (callFrame) previousRoomClosed = callFrame.destroy().catch(() => {});
    };
  }, [valid, roomUrl, userName, uniqueRoom, role, meetingToken]);

  useEffect(() => {
    if (!startedAt || phase !== 'live') return undefined;
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [startedAt, phase]);

  const overlay = (icon, title, text, action) => (
    <Stack
      alignItems="center"
      justifyContent="center"
      spacing={2}
      style={callBackground}
      sx={{
        position: 'absolute',
        inset: 0,
        px: 3,
        textAlign: 'center',
      }}
    >
      {icon}
      <Typography variant="h5">{title}</Typography>
      {text && <Typography sx={{ opacity: 0.75, maxWidth: 420 }}>{text}</Typography>}
      {action}
    </Stack>
  );

  const closeButton = (
    <Button
      variant="outlined"
      onClick={() => {
        window.close();
        // Still here: the browser only closes tabs the site opened.
        window.location.assign(isGuest ? '/' : '/dashboard');
      }}
      sx={{ color: 'common.white', borderColor: 'grey.500', borderRadius: 8, px: 4 }}
    >
      {t('close')}
    </Button>
  );

  return (
    <Stack
      sx={{
        position: 'fixed',
        inset: 0,
        bgcolor: '#0A2421',
        color: 'common.white',
        // The theme gives every Typography a dark colour of its own.
        '& .MuiTypography-root': { color: 'inherit' },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.5}
        sx={{ px: { xs: 2, md: 3 }, height: 56, flexShrink: 0, bgcolor: '#0F2F2A' }}
      >
        <Iconify
          icon="solar:videocamera-record-bold"
          width={22}
          sx={{ color: 'primary.main', flexShrink: 0 }}
        />
        <Typography variant="subtitle1" noWrap sx={{ flexGrow: 1 }}>
          {otherName || t('Hakeemna video call')}
        </Typography>
        {phase === 'live' && startedAt && (
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            aria-label={t('Call duration')}
            sx={{ px: 1.5, py: 0.5, borderRadius: 8, bgcolor: 'rgba(255,255,255,0.1)' }}
          >
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main' }} />
            <Typography variant="subtitle2" dir="ltr" sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatTime(seconds)}
            </Typography>
          </Stack>
        )}
      </Stack>

      <Box sx={{ position: 'relative', flexGrow: 1, minHeight: 0 }}>
        {/* Always mounted: Daily shows its own camera/microphone prompts in here while joining. */}
        <Box ref={containerRef} sx={{ position: 'absolute', inset: 0 }} />

        {valid && phase === 'connecting' && (
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            justifyContent="center"
            sx={{ position: 'absolute', bottom: 24, width: 1, pointerEvents: 'none' }}
          >
            <CircularProgress size={18} sx={{ color: 'common.white' }} />
            <Typography variant="body2">{t('Connecting')}…</Typography>
          </Stack>
        )}
        {phase === 'ended' &&
          overlay(
            <Iconify icon="solar:end-call-bold" width={56} sx={{ color: 'error.main' }} />,
            t('The call has ended'),
            startedAt ? (
              <Box component="span" dir="ltr">
                {formatTime(seconds)}
              </Box>
            ) : null,
            closeButton
          )}
        {(phase === 'failed' || !valid) &&
          overlay(
            <Iconify icon="solar:danger-circle-bold" width={56} sx={{ color: 'warning.main' }} />,
            t('Could not open the call'),
            t('Check your internet connection and allow the camera and microphone, then try again'),
            <Stack direction="row" spacing={2}>
              {valid && (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => window.location.reload()}
                  sx={{ borderRadius: 8, px: 4 }}
                >
                  {t('Try again')}
                </Button>
              )}
              {closeButton}
            </Stack>
          )}
      </Box>
    </Stack>
  );
}
