import { useState } from 'react';

import { Tab, Card, Tabs, Stack, Switch, Container, Typography, FormControlLabel } from '@mui/material';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { useTranslate } from 'src/locales';
import { useClinicLabOrders } from 'src/api/lab';

import LabOrdersTable from '../lab-orders-table';

// ----------------------------------------------------------------------
// Doctor workspace: lab orders the signed-in clinic user may see (work-group scoped by the API).

const TABS = [
  { value: '', label: 'All' },
  { value: 'requested,accepted', label: 'Waiting for the lab' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'results_ready', label: 'Results ready' },
  { value: 'completed', label: 'Completed' },
  { value: 'declined,cancelled', label: 'Declined / cancelled' },
];

export default function ClinicLabOrdersView() {
  const { t } = useTranslate();
  const router = useRouter();
  const [status, setStatus] = useState('results_ready');
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(1);
  const limit = 20;
  const { data, isLoading } = useClinicLabOrders({ status, mine: mine ? 'true' : undefined, page, limit });

  return (
    <Container maxWidth="xl">
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" sx={{ mb: 3 }}>
        <Typography variant="h4">{t('Lab Orders')}</Typography>
        <FormControlLabel
          control={
            <Switch
              checked={mine}
              onChange={(e) => {
                setMine(e.target.checked);
                setPage(1);
              }}
            />
          }
          label={t('Only my orders')}
        />
      </Stack>
      <Card>
        <Tabs
          value={status}
          onChange={(e, v) => {
            setStatus(v);
            setPage(1);
          }}
          variant="scrollable"
          sx={{ px: 2, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          {TABS.map((tab) => (
            <Tab key={tab.value || 'all'} value={tab.value} label={t(tab.label)} />
          ))}
        </Tabs>
        <LabOrdersTable
          rows={data?.rows}
          loading={isLoading}
          show={['patient', 'lab', 'doctor']}
          onOpen={(row) => router.push(paths.lab.clinicOrder(row._id))}
          total={data?.total || 0}
          page={page}
          limit={limit}
          onPageChange={setPage}
        />
      </Card>
    </Container>
  );
}
