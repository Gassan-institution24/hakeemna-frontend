import PropTypes from 'prop-types';

import { Box, Stack, Typography } from '@mui/material';

import { fDateTime } from 'src/utils/format-time';

import { useTranslate } from 'src/locales';
import { useLabTimeline } from 'src/api/lab';

import { PanelCard } from 'src/components/panel-card';

import { EVENT_LABEL } from './lab-utils';

// ----------------------------------------------------------------------

const DOT = {
  ORDER_CANCELLED: 'error.main',
  LAB_DECLINED: 'error.main',
  NOTIFICATION_FAILED: 'error.main',
  REPORT_VERIFIED: 'success.main',
  REPORT_AMENDED: 'warning.main',
  ORDER_COMPLETED: 'success.main',
};

export default function TimelinePanel({ orderId, refreshKey }) {
  const { t } = useTranslate();
  const { data } = useLabTimeline(orderId ? `${orderId}` : null);
  const events = data || [];
  // refreshKey is only used to re-render after actions (SWR revalidates on focus anyway)
  return (
    <PanelCard icon="solar:history-bold-duotone" title={t('Activity')} key={refreshKey}>
      <Stack spacing={0}>
        {!events.length && (
          <Typography variant="body2" color="text.secondary">
            {t('No activity yet.')}
          </Typography>
        )}
        {events.map((e, index) => (
          <Stack key={e._id} direction="row" spacing={1.5}>
            <Stack alignItems="center">
              <Box sx={{ width: 10, height: 10, mt: 0.75, borderRadius: '50%', bgcolor: DOT[e.type] || 'primary.main' }} />
              {index < events.length - 1 && <Box sx={{ flexGrow: 1, width: 2, bgcolor: 'divider' }} />}
            </Stack>
            <Box sx={{ pb: 2 }}>
              <Typography variant="body2">{t(EVENT_LABEL[e.type] || e.type)}</Typography>
              <Typography variant="caption" color="text.secondary" component="div">
                {fDateTime(e.created_at)}
                {e.actor_name ? ` · ${e.actor_name}` : ''}
              </Typography>
              {e.data?.reason && (
                <Typography variant="caption" color="text.secondary" component="div">
                  {t('Reason')}: {e.data.reason}
                </Typography>
              )}
              {e.data?.error && (
                <Typography variant="caption" color="error.main" component="div" dir="ltr">
                  {e.data.error}
                </Typography>
              )}
            </Box>
          </Stack>
        ))}
      </Stack>
    </PanelCard>
  );
}

TimelinePanel.propTypes = {
  orderId: PropTypes.string,
  refreshKey: PropTypes.number,
};
