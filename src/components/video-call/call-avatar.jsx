import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import Avatar from '@mui/material/Avatar';
import { keyframes } from '@mui/material/styles';

import Iconify from 'src/components/iconify';

// Dark Hakeemna-green backdrop shared by every call screen. Use it as `style`, not `sx`: the
// right-to-left style plugin rewrites percentages inside `background` and breaks it in Arabic.
export const callBackground = {
  background: 'radial-gradient(120% 90% at 50% 0%, #1c695d 0%, #123f39 45%, #0a2421 100%)',
};

const ripple = keyframes`
  0% { transform: scale(1); opacity: 0.55; }
  100% { transform: scale(1.9); opacity: 0; }
`;

// First letters of the first two words, without a title ("Dr. Naim", "Dr.naim", "د. نعيم").
function initialsOf(name) {
  return String(name || '')
    .trim()
    .replace(/^(dr|doctor|د|دكتور|دكتورة|الدكتور|الدكتورة)(\.\s*|\s+)/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join(' ')
    .toUpperCase();
}

// The other person's picture (or initials), with rings spreading out of it while it rings.
export default function CallAvatar({ name, src, ringing, size = 112 }) {
  return (
    <Box sx={{ position: 'relative', width: size, height: size, mx: 'auto' }}>
      {ringing &&
        [0, 0.8, 1.6].map((delay) => (
          <Box
            key={delay}
            sx={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              bgcolor: 'primary.main',
              animation: `${ripple} 2.4s ease-out ${delay}s infinite both`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none', opacity: 0 },
            }}
          />
        ))}
      <Avatar
        src={src || undefined}
        alt={name}
        sx={{
          width: 1,
          height: 1,
          position: 'relative',
          bgcolor: 'primary.main',
          color: 'common.white',
          fontSize: size * 0.34,
          fontWeight: 700,
          border: '4px solid rgba(255,255,255,0.18)',
        }}
      >
        {initialsOf(name) || <Iconify icon="solar:user-bold" width={size * 0.45} />}
      </Avatar>
    </Box>
  );
}

CallAvatar.propTypes = {
  name: PropTypes.string,
  src: PropTypes.string,
  ringing: PropTypes.bool,
  size: PropTypes.number,
};
