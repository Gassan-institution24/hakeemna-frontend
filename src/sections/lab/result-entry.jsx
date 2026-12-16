import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Stack,
  Alert,
  Button,
  MenuItem,
  TextField,
  IconButton,
  Typography,
} from '@mui/material';

import { useTranslate } from 'src/locales';
import { labApi, labErrorMessage } from 'src/api/lab';

import Iconify from 'src/components/iconify';
import { PanelCard } from 'src/components/panel-card';
import { useSnackbar } from 'src/components/snackbar';

import { useLabNames } from './lab-utils';

// ----------------------------------------------------------------------
// L04 — Lab enters structured results as a draft. For a panel (e.g. CBC) add one row per
// component the lab actually reports; nothing is pre-filled from guesses.

const FLAGS = ['', 'normal', 'low', 'high', 'abnormal', 'critical'];

const emptyRow = (item, nameText = '') => ({
  key: `${Date.now()}-${Math.random()}`,
  item,
  name: nameText,
  value_type: 'number',
  value: '',
  unit: '',
  reference_range: '',
  flag: '',
  note: '',
});

const toRow = (obs) => ({
  key: obs._id,
  item: obs.item,
  name: obs.name,
  value_type: obs.value_type,
  value: obs.value_type === 'text' ? obs.value_text : obs.value_number ?? '',
  unit: obs.unit || '',
  reference_range: obs.reference_range || '',
  flag: obs.flag || '',
  note: obs.note || '',
});

export default function ResultEntry({ order, draft, onSaved }) {
  const { t } = useTranslate();
  const { isAr, itemName } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();
  const activeItems = (order.items || []).filter((i) => i.status !== 'cancelled');

  const initialRows = () =>
    draft?.observations?.length
      ? draft.observations.map(toRow)
      : activeItems.map((item) => emptyRow(item._id, itemName(item)));

  const [rows, setRows] = useState(initialRows);
  const [conclusion, setConclusion] = useState(draft?.conclusion || '');
  const [collectedAt, setCollectedAt] = useState(
    draft?.collected_at ? String(draft.collected_at).slice(0, 16) : ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // A different draft arrived (e.g. after "Amend"): start from it.
  useEffect(() => {
    setRows(initialRows());
    setConclusion(draft?.conclusion || '');
    setCollectedAt(draft?.collected_at ? String(draft.collected_at).slice(0, 16) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft?._id]);

  const update = (key, field, value) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const remove = (key) => setRows((prev) => prev.filter((r) => r.key !== key));
  const addFor = (itemId) => setRows((prev) => [...prev, emptyRow(itemId)]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await labApi.saveDraft(order._id, {
        observations: rows
          .filter((r) => String(r.value).trim() !== '' || r.name.trim() !== '')
          .map(({ key, ...r }) => r),
        conclusion,
        collected_at: collectedAt || undefined,
      });
      enqueueSnackbar(t('Draft saved'));
      onSaved();
    } catch (err) {
      setError(labErrorMessage(err, isAr));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PanelCard
      icon="solar:pen-new-square-bold-duotone"
      title={draft?.version > 1 ? `${t('Enter results')} — ${t('Version')} ${draft.version}` : t('Enter results')}
    >
      <Stack spacing={2}>
        <Typography variant="caption" color="text.secondary">
          {t('Results are saved as a draft. A lab verifier must verify them before the clinic can rely on them.')}
        </Typography>

        {activeItems.map((item) => (
          <Box key={item._id}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
              <Typography variant="subtitle2">{itemName(item)}</Typography>
              <Button size="small" onClick={() => addFor(item._id)} startIcon={<Iconify icon="mingcute:add-line" />}>
                {t('Add value')}
              </Button>
            </Stack>
            <Stack spacing={1}>
              {rows
                .filter((r) => r.item === item._id)
                .map((r) => (
                  <Stack key={r.key} direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ md: 'center' }}>
                    <TextField size="small" label={t('Name')} value={r.name} onChange={(e) => update(r.key, 'name', e.target.value)} sx={{ flex: 2 }} />
                    <TextField
                      select
                      size="small"
                      label={t('Type')}
                      value={r.value_type}
                      onChange={(e) => update(r.key, 'value_type', e.target.value)}
                      sx={{ width: 110 }}
                    >
                      <MenuItem value="number">{t('Number')}</MenuItem>
                      <MenuItem value="text">{t('Text')}</MenuItem>
                    </TextField>
                    <TextField
                      size="small"
                      label={t('Result')}
                      value={r.value}
                      onChange={(e) => update(r.key, 'value', e.target.value)}
                      inputProps={{ dir: 'ltr', inputMode: r.value_type === 'number' ? 'decimal' : 'text' }}
                      sx={{ flex: 1 }}
                    />
                    <TextField size="small" label={t('Unit')} value={r.unit} onChange={(e) => update(r.key, 'unit', e.target.value)} inputProps={{ dir: 'ltr' }} sx={{ width: 110 }} />
                    <TextField
                      size="small"
                      label={t('Reference range')}
                      value={r.reference_range}
                      onChange={(e) => update(r.key, 'reference_range', e.target.value)}
                      inputProps={{ dir: 'ltr' }}
                      sx={{ width: 150 }}
                    />
                    <TextField select size="small" label={t('Flag')} value={r.flag} onChange={(e) => update(r.key, 'flag', e.target.value)} sx={{ width: 120 }}>
                      {FLAGS.map((f) => (
                        <MenuItem key={f || 'none'} value={f}>
                          {f ? t(f) : '—'}
                        </MenuItem>
                      ))}
                    </TextField>
                    <IconButton onClick={() => remove(r.key)} aria-label={t('Remove')}>
                      <Iconify icon="solar:trash-bin-trash-bold" sx={{ color: 'error.main' }} />
                    </IconButton>
                  </Stack>
                ))}
            </Stack>
          </Box>
        ))}

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            type="datetime-local"
            size="small"
            label={t('Sample collected at')}
            value={collectedAt}
            onChange={(e) => setCollectedAt(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: { md: 260 } }}
          />
          <TextField
            size="small"
            fullWidth
            multiline
            label={t('Comment')}
            value={conclusion}
            onChange={(e) => setConclusion(e.target.value)}
          />
        </Stack>

        {error && <Alert severity="error">{error}</Alert>}

        <Stack direction="row" justifyContent="flex-end">
          <LoadingButton variant="contained" loading={saving} onClick={handleSave} startIcon={<Iconify icon="solar:diskette-bold" />}>
            {t('Save draft')}
          </LoadingButton>
        </Stack>
      </Stack>
    </PanelCard>
  );
}

ResultEntry.propTypes = {
  order: PropTypes.object,
  draft: PropTypes.object,
  onSaved: PropTypes.func,
};
