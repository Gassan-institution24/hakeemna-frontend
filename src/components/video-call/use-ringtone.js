import { useRef, useState, useEffect, useCallback } from 'react';

export const INCOMING_RINGTONE = '/sounds/incoming-call.wav';
export const OUTGOING_RINGTONE = '/sounds/outgoing-call.wav';

/**
 * Loops a call sound while `ringing` is true.
 *
 * Browsers refuse to play sound on a page the person has not touched yet. When that happens
 * `blocked` is true and the sound starts on their first click, tap or key press, so the UI can
 * ask for one. An <audio> element (not timers) does the looping, because browsers slow timers
 * down in background tabs, which is where a ringtone matters most.
 *
 * @param {string} src
 * @param {boolean} ringing
 * @returns {{ blocked: boolean }}
 */
export function useRingtone(src, ringing) {
  const audioRef = useRef(null);
  const ringingRef = useRef(ringing);
  const [blocked, setBlocked] = useState(false);

  const start = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !ringingRef.current) return;
    audio.muted = false;
    audio
      .play()
      .then(() => {
        setBlocked(false);
        // It may have stopped ringing while the browser was getting the sound ready.
        if (!ringingRef.current) audio.pause();
      })
      .catch((error) => {
        // AbortError only means we paused it before it began.
        if (error?.name === 'NotAllowedError') setBlocked(true);
      });
  }, []);

  useEffect(() => {
    // `click` rather than `pointerdown`: on touch screens only a finished tap counts as the person
    // having interacted with the page.
    const events = ['click', 'keydown'];
    const audio = new Audio(src);
    audio.loop = true;
    audio.preload = 'auto';
    audioRef.current = audio;

    // Any first touch of the page unlocks sound. Safari unlocks each element separately, so the
    // element itself is played silently once, ready for a call that comes later.
    const unlock = () => {
      events.forEach((name) => window.removeEventListener(name, unlock));
      if (ringingRef.current) {
        start();
        return;
      }
      audio.muted = true;
      audio
        .play()
        .then(() => {
          if (ringingRef.current) {
            audio.muted = false;
            return;
          }
          audio.pause();
          audio.currentTime = 0;
        })
        .catch(() => {});
    };
    events.forEach((name) => window.addEventListener(name, unlock));

    return () => {
      events.forEach((name) => window.removeEventListener(name, unlock));
      audio.pause();
      audioRef.current = null;
    };
  }, [src, start]);

  useEffect(() => {
    ringingRef.current = ringing;
    const audio = audioRef.current;
    if (!audio) return;
    if (ringing) {
      audio.currentTime = 0;
      start();
    } else {
      audio.pause();
      setBlocked(false);
    }
  }, [ringing, start]);

  return { blocked };
}
