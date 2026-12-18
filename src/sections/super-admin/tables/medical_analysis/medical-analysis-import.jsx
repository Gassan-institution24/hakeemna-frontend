import * as XLSX from 'xlsx';
import PropTypes from 'prop-types';
import { useRef, useState } from 'react';

import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import LinearProgress from '@mui/material/LinearProgress';

import axiosInstance from 'src/utils/axios';

import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';

import RowsTable from '../../gassan-only/rows-table';

// ----------------------------------------------------------------------
// "Template" + "Import Excel" for the medical analysis table: the tests a doctor picks from in
// "New laboratory order". The file is checked on the server first (preview: new, updates an
// existing test, notes), then imported.
// Matching rules: hakeemna-backend/controller/fixedData/medicalAnalysisImport.controller.js

export const MEDICAL_ANALYSIS_FIELDS = [
  'name_english',
  'name_arabic',
  'medical_analysis_group',
  'description',
];

const LABELS = {
  name_english: 'Name (English)',
  name_arabic: 'Name (Arabic)',
  medical_analysis_group: 'Group / department',
  description: 'Description',
};

const rowColumns = (recognised = []) => [
  { id: 'row', label: 'Excel row' },
  { id: 'action', label: 'Action' },
  ...recognised.map((f) => ({ id: f, label: LABELS[f] || f })),
];

function downloadTemplate() {
  const sheet = XLSX.utils.aoa_to_sheet([
    MEDICAL_ANALYSIS_FIELDS,
    ['Complete Blood Count (CBC)', 'تعداد الدم الكامل', 'Hematology', ''],
  ]);
  sheet['!cols'] = [{ wch: 32 }, { wch: 32 }, { wch: 24 }, { wch: 32 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'tests');
  XLSX.writeFile(workbook, 'medical-analysis-template.xlsx');
}

export default function MedicalAnalysisImport({ onImported }) {
  const { enqueueSnackbar } = useSnackbar();
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null); // { summary, rows }
  const [busy, setBusy] = useState(false);

  const send = (url, picked) => {
    const fd = new FormData();
    fd.append('file', picked);
    return axiosInstance.post(url, fd, { timeout: 10 * 60 * 1000 });
  };

  const handlePick = async (event) => {
    const picked = event.target.files?.[0];
    event.target.value = ''; // lets the same file be picked again
    if (!picked) return;
    setFile(picked);
    setBusy(true);
    try {
      const { data } = await send('/api/medicalanalysis/import/preview', picked);
      setPreview(data);
    } catch (err) {
      enqueueSnackbar(err?.message || 'Could not read this Excel file', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async () => {
    setBusy(true);
    try {
      const { data } = await send('/api/medicalanalysis/import', file);
      enqueueSnackbar(
        `Imported: ${data.result.created} new tests, ${data.result.updated} updated`,
        {
          variant: 'success',
        }
      );
      setPreview(null);
      onImported?.();
    } catch (err) {
      enqueueSnackbar(err?.message || 'Import failed', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const s = preview?.summary;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xlsm,.xls,.csv"
        hidden
        onChange={handlePick}
      />
      <Button
        variant="text"
        onClick={downloadTemplate}
        startIcon={<Iconify icon="solar:download-minimalistic-bold" />}
      >
        Template
      </Button>
      <Button
        variant="outlined"
        disabled={busy}
        onClick={() => fileInputRef.current?.click()}
        startIcon={<Iconify icon="solar:import-bold" />}
      >
        {busy && !preview ? 'Reading…' : 'Import Excel'}
      </Button>

      <Dialog open={!!preview} onClose={() => !busy && setPreview(null)} fullWidth maxWidth="lg">
        <DialogTitle>Import medical analysis tests — {file?.name}</DialogTitle>
        {s && (
          <DialogContent dividers>
            <Stack direction="row" spacing={4} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
              {[
                ['rows in file', s.rows_in_file],
                ['new tests', s.new, 'success.main'],
                ['update existing', s.update, 'info.main'],
                ['groups', s.groups],
                ['repeated in file (merged)', s.repeated_in_file],
                ['skipped (no name)', s.skipped_no_name],
              ].map(([label, value, color]) => (
                <Box key={label}>
                  <Typography variant="h5" sx={{ color: color || 'text.primary' }}>
                    {value}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {label}
                  </Typography>
                </Box>
              ))}
            </Stack>

            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Columns recognised
            </Typography>
            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
              {s.columns_recognised.map((c) => (
                <Chip key={c} label={LABELS[c] || c} size="small" />
              ))}
            </Stack>

            {!!s.notes.length && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                <Box component="ul" sx={{ m: 0, pl: 2 }}>
                  {s.notes.map((n, i) => (
                    <li key={i}>
                      <Typography variant="caption">{n}</Typography>
                    </li>
                  ))}
                </Box>
              </Alert>
            )}

            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              A row with the same English or Arabic name as a test already in the table updates it
              instead of adding a duplicate. The group becomes the &ldquo;Department&rdquo; filter
              in the laboratory order screen.
            </Typography>

            <RowsTable rows={preview.rows} columns={rowColumns(s.columns_recognised)} />
          </DialogContent>
        )}
        {busy && <LinearProgress />}
        <DialogActions>
          <Button disabled={busy} onClick={() => setPreview(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={busy || !s || (!s.new && !s.update)}
            onClick={handleImport}
          >
            Import {s ? s.new + s.update : ''} tests
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

MedicalAnalysisImport.propTypes = {
  onImported: PropTypes.func,
};
