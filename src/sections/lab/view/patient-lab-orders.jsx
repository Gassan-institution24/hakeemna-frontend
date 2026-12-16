import { useState } from 'react';
import PropTypes from 'prop-types';

import { Box, Tab, Tabs, Stack, Button, Typography } from '@mui/material';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { fDate } from 'src/utils/format-time';

import { useTranslate } from 'src/locales';
import { useClinicLabOrders, usePatientLabResults } from 'src/api/lab';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import { PanelCard } from 'src/components/panel-card';

import LabOrdersTable from '../lab-orders-table';
import NewOrderDialog from '../new-order-dialog';
import { FLAG_COLOR, useLabNames } from '../lab-utils';

// ----------------------------------------------------------------------
// Patient profile -> "Lab Orders": the patient's orders in this clinic, a New order button, and
// verified values over time (one series per test + component + unit).

export default function PatientLabOrders({ uspId, patientName }) {
  const { t } = useTranslate();
  const router = useRouter();
  const [tab, setTab] = useState('orders');
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const limit = 10;
  const orders = useClinicLabOrders(uspId ? { patient: uspId, page, limit } : null);

  return (
    <PanelCard
      icon="solar:test-tube-bold-duotone"
      title={t('Lab Orders')}
      action={
        <Button size="small" variant="contained" onClick={() => setOpen(true)} startIcon={<Iconify icon="mingcute:add-line" />}>
          {t('New lab order')}
        </Button>
      }
    >
      <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab value="orders" label={t('Orders')} />
        <Tab value="trends" label={t('Results over time')} />
      </Tabs>

      {tab === 'orders' && (
        <LabOrdersTable
          rows={orders.data?.rows}
          loading={orders.isLoading}
          show={['lab', 'doctor']}
          onOpen={(row) => router.push(paths.lab.clinicOrder(row._id))}
          total={orders.data?.total || 0}
          page={page}
          limit={limit}
          onPageChange={setPage}
        />
      )}
      {tab === 'trends' && <ResultTrends uspId={uspId} />}

      <NewOrderDialog
        open={open}
        onClose={() => setOpen(false)}
        uspId={uspId}
        patientName={patientName}
        onCreated={(order) => {
          setOpen(false);
          orders.refetch();
          if (order?._id) router.push(paths.lab.clinicOrder(order._id));
        }}
      />
    </PanelCard>
  );
}

PatientLabOrders.propTypes = {
  uspId: PropTypes.string,
  patientName: PropTypes.string,
};

// ----------------------------------------------------------------------

function ResultTrends({ uspId }) {
  const { t } = useTranslate();
  const { isAr } = useLabNames();
  const { data, isLoading } = usePatientLabResults(uspId);
  const series = data || [];

  if (isLoading) return null;
  if (!series.length) {
    return (
      <Typography variant="body2" color="text.secondary">
        {t('No verified results yet.')}
      </Typography>
    );
  }

  return (
    <Stack spacing={2}>
      {series.map((s) => (
        <Box key={s.key} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, p: 1.5 }}>
          <Typography variant="subtitle2">
            {(isAr ? s.test_name_arabic || s.test_name_english : s.test_name_english || s.test_name_arabic) || ''}
            {s.component ? ` — ${s.component}` : ''}
            {s.unit && (
              <Box component="span" dir="ltr" sx={{ color: 'text.secondary', fontWeight: 400 }}>
                {` (${s.unit})`}
              </Box>
            )}
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1, overflowX: 'auto', pb: 0.5 }}>
            {s.points.map((p) => (
              <Box
                key={`${p.order}-${p.report_version}`}
                sx={{ minWidth: 96, px: 1, py: 0.75, borderRadius: 1, bgcolor: 'background.neutral', textAlign: 'center' }}
              >
                <Typography variant="caption" color="text.secondary" component="div">
                  {fDate(p.date)}
                </Typography>
                <Typography variant="subtitle2" dir="ltr">
                  {typeof p.value === 'number' ? p.value.toLocaleString('en-US') : p.value}
                </Typography>
                {p.flag && p.flag !== 'normal' && (
                  <Label color={FLAG_COLOR[p.flag] || 'default'} sx={{ mt: 0.5 }}>
                    {t(p.flag)}
                  </Label>
                )}
              </Box>
            ))}
          </Stack>
        </Box>
      ))}
    </Stack>
  );
}

ResultTrends.propTypes = { uspId: PropTypes.string };
