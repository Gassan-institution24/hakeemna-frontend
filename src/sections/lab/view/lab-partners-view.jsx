import { useState } from 'react';

import {
  Card,
  Table,
  Stack,
  Button,
  Dialog,
  TableRow,
  Container,
  TableBody,
  TableCell,
  TableHead,
  TextField,
  Typography,
  DialogTitle,
  DialogContent,
  TableContainer,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { useDebounce } from 'src/hooks/use-debounce';

import { useTranslate } from 'src/locales';
import { labApi, useLabPartners } from 'src/api/lab';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';
import EmptyContent from 'src/components/empty-content';

import { useLabNames } from '../lab-utils';
import LabPartnerForm from './lab-partner-form';

// ----------------------------------------------------------------------

export const PARTNER_STATUS = {
  pending: { label: 'Pending', color: 'warning' },
  verified: { label: 'Verified', color: 'success' },
  suspended: { label: 'Suspended', color: 'error' },
};

export default function LabPartnersView() {
  const { t } = useTranslate();
  const router = useRouter();
  const { name } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();
  const [q, setQ] = useState('');
  const query = useDebounce(q, 300);
  const [creating, setCreating] = useState(false);
  const { data, isLoading, refetch } = useLabPartners({ q: query });
  const partners = data || [];

  return (
    <Container maxWidth="xl">
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
        <Typography variant="h4">{t('Partner labs')}</Typography>
        <Button variant="contained" startIcon={<Iconify icon="mingcute:add-line" />} onClick={() => setCreating(true)}>
          {t('New lab')}
        </Button>
      </Stack>
      <Card>
        <Stack sx={{ p: 2 }}>
          <TextField size="small" placeholder={t('Search')} value={q} onChange={(e) => setQ(e.target.value)} sx={{ maxWidth: 360 }} />
        </Stack>
        {!isLoading && !partners.length ? (
          <EmptyContent title={t('No labs')} sx={{ py: 6 }} />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('Name')}</TableCell>
                  <TableCell>{t('Contact')}</TableCell>
                  <TableCell>{t('Users')}</TableCell>
                  <TableCell>{t('Status')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {partners.map((p) => (
                  <TableRow key={p._id} hover sx={{ cursor: 'pointer' }} onClick={() => router.push(paths.lab.partner(p._id))}>
                    <TableCell>{name(p)}</TableCell>
                    <TableCell dir="ltr" sx={{ textTransform: 'none' }}>
                      {[p.phone, p.email].filter(Boolean).join(' · ')}
                    </TableCell>
                    <TableCell>{p.users_count}</TableCell>
                    <TableCell>
                      <Label color={PARTNER_STATUS[p.status]?.color}>{t(PARTNER_STATUS[p.status]?.label || p.status)}</Label>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      <Dialog open={creating} onClose={() => setCreating(false)} fullWidth maxWidth="md">
        <DialogTitle>{t('New lab')}</DialogTitle>
        <DialogContent sx={{ pt: '8px !important', pb: 3 }}>
          <LabPartnerForm
            submitLabel={t('Create')}
            onSubmit={async (body) => {
              const { data: created } = await labApi.createPartner(body);
              enqueueSnackbar(t('Lab created'));
              setCreating(false);
              refetch();
              router.push(paths.lab.partner(created._id));
            }}
          />
        </DialogContent>
      </Dialog>
    </Container>
  );
}
