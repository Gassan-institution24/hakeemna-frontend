import { Card, Container, Typography } from '@mui/material';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { useTranslate } from 'src/locales';
import { useMyLabOrders } from 'src/api/lab';

import LabOrdersTable from '../lab-orders-table';

// ----------------------------------------------------------------------
// Patient portal: the patient's own lab orders across clinics.

export default function MyLabOrdersView() {
  const { t } = useTranslate();
  const router = useRouter();
  const { data, isLoading } = useMyLabOrders();

  return (
    <Container maxWidth="lg">
      <Typography variant="h4" sx={{ mb: 3 }}>
        {t('My lab tests')}
      </Typography>
      <Card>
        <LabOrdersTable
          rows={data}
          loading={isLoading}
          show={['clinic', 'lab', 'doctor']}
          onOpen={(row) => router.push(paths.lab.myOrder(row._id))}
        />
      </Card>
    </Container>
  );
}
