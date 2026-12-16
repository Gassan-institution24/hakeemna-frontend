import { useState } from 'react';

import { Tab, Card, Tabs, Stack, Container, Typography } from '@mui/material';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { useTranslate } from 'src/locales';
import { useAuthContext } from 'src/auth/hooks';
import { usePortalLabOrders } from 'src/api/lab';

import Label from 'src/components/label';

import { useLabNames } from '../lab-utils';
import LabOrdersTable from '../lab-orders-table';

// ----------------------------------------------------------------------
// Lab portal inbox: only orders sent to the signed-in user's lab.

const TABS = [
  { value: 'requested', label: 'New', color: 'info' },
  { value: 'accepted,in_progress', label: 'In progress', color: 'warning' },
  { value: 'results_ready', label: 'Results ready', color: 'success' },
  { value: 'completed', label: 'Completed', color: 'default' },
  { value: 'declined,cancelled', label: 'Declined / cancelled', color: 'error' },
  { value: '', label: 'All', color: 'default' },
];

export default function LabPortalOrdersView() {
  const { t } = useTranslate();
  const router = useRouter();
  const { user } = useAuthContext();
  const { name } = useLabNames();
  const [status, setStatus] = useState('requested');
  const [page, setPage] = useState(1);
  const limit = 20;
  const { data, isLoading } = usePortalLabOrders({ status, page, limit });
  const counts = data?.counts || {};
  const countOf = (value) =>
    value ? value.split(',').reduce((sum, s) => sum + (counts[s] || 0), 0) : Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <Container maxWidth="xl">
      <Stack sx={{ mb: 3 }}>
        <Typography variant="h4">{t('Lab orders')}</Typography>
        {user?.lab_partner && (
          <Typography variant="body2" color="text.secondary">
            {name(user.lab_partner)}
            {user.lab_role === 'verifier' ? ` · ${t('Verifier')}` : ` · ${t('Operator')}`}
          </Typography>
        )}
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
            <Tab
              key={tab.value || 'all'}
              value={tab.value}
              iconPosition="end"
              icon={<Label color={tab.color}>{countOf(tab.value)}</Label>}
              label={t(tab.label)}
            />
          ))}
        </Tabs>
        <LabOrdersTable
          rows={data?.rows}
          loading={isLoading}
          show={['patient', 'clinic']}
          onOpen={(row) => router.push(paths.lab.portalOrder(row._id))}
          total={data?.total || 0}
          page={page}
          limit={limit}
          onPageChange={setPage}
        />
      </Card>
    </Container>
  );
}
