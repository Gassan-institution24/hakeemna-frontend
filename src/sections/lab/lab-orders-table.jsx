import PropTypes from 'prop-types';

import {
  Box,
  Table,
  Stack,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  TableContainer,
  TablePagination,
  CircularProgress,
} from '@mui/material';

import { fDateTime } from 'src/utils/format-time';

import { useTranslate } from 'src/locales';

import EmptyContent from 'src/components/empty-content';

import { useLabNames } from './lab-utils';
import LabStatusLabel, { PriorityLabel } from './lab-status-label';

// ----------------------------------------------------------------------
// Orders list used by the doctor, the lab portal and the patient profile.
// `show` picks the extra columns: patient / clinic / lab / doctor.

export default function LabOrdersTable({ rows, loading, show = [], onOpen, total, page, limit, onPageChange }) {
  const { t } = useTranslate();
  const { name, itemName } = useLabNames();
  const has = (col) => show.includes(col);

  if (loading && !rows?.length) {
    return (
      <Stack alignItems="center" sx={{ py: 6 }}>
        <CircularProgress size={28} />
      </Stack>
    );
  }
  if (!rows?.length) {
    return <EmptyContent title={t('No lab orders')} sx={{ py: 6 }} />;
  }

  const testsSummary = (items = []) => {
    const names = items.map(itemName).filter(Boolean);
    return names.length > 3 ? `${names.slice(0, 3).join('، ')} +${names.length - 3}` : names.join('، ');
  };

  return (
    <>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t('Order')}</TableCell>
              {has('patient') && <TableCell>{t('Patient')}</TableCell>}
              {has('clinic') && <TableCell>{t('Clinic')}</TableCell>}
              <TableCell>{t('Tests')}</TableCell>
              {has('lab') && <TableCell>{t('Lab')}</TableCell>}
              {has('doctor') && <TableCell>{t('Doctor')}</TableCell>}
              <TableCell>{t('Status')}</TableCell>
              <TableCell>{t('Created')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row._id} hover sx={{ cursor: 'pointer' }} onClick={() => onOpen(row)}>
                <TableCell>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="subtitle2" dir="ltr">
                      #{row.code}
                    </Typography>
                    <PriorityLabel priority={row.priority} />
                  </Stack>
                </TableCell>
                {has('patient') && <TableCell>{name(row.unit_service_patient)}</TableCell>}
                {has('clinic') && <TableCell>{name(row.unit_service)}</TableCell>}
                <TableCell sx={{ maxWidth: 320 }}>
                  <Typography variant="body2" noWrap title={testsSummary(row.items)}>
                    {testsSummary(row.items)}
                  </Typography>
                </TableCell>
                {has('lab') && (
                  <TableCell>
                    {row.lab_partner ? (
                      name(row.lab_partner)
                    ) : (
                      <Box component="span" sx={{ color: 'text.disabled' }}>
                        {t('No partner lab')}
                      </Box>
                    )}
                  </TableCell>
                )}
                {has('doctor') && <TableCell>{name(row.employee)}</TableCell>}
                <TableCell>
                  <LabStatusLabel status={row.status} />
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{fDateTime(row.created_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {onPageChange && total > limit && (
        <TablePagination
          component="div"
          count={total}
          page={page - 1}
          rowsPerPage={limit}
          rowsPerPageOptions={[limit]}
          onPageChange={(e, p) => onPageChange(p + 1)}
        />
      )}
    </>
  );
}

LabOrdersTable.propTypes = {
  rows: PropTypes.array,
  loading: PropTypes.bool,
  show: PropTypes.arrayOf(PropTypes.string),
  onOpen: PropTypes.func,
  total: PropTypes.number,
  page: PropTypes.number,
  limit: PropTypes.number,
  onPageChange: PropTypes.func,
};
