import PropTypes from 'prop-types';
import { useMemo, useState, useEffect } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Tab,
  Grid,
  Chip,
  Tabs,
  Stack,
  Alert,
  Radio,
  Button,
  Dialog,
  Divider,
  Tooltip,
  Checkbox,
  MenuItem,
  TextField,
  IconButton,
  Typography,
  RadioGroup,
  DialogTitle,
  ToggleButton,
  DialogContent,
  DialogActions,
  FormControlLabel,
  CircularProgress,
  ToggleButtonGroup,
} from '@mui/material';

import { useDebounce } from 'src/hooks/use-debounce';

import { useTranslate } from 'src/locales';
import {
  labApi,
  useLabCatalog,
  useLabMostUsed,
  labErrorMessage,
  useOrderableLabs,
  useLabTestFavorites,
  useLabCatalogGroups,
} from 'src/api/lab';

import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';

import { useLabNames, newIdempotencyKey } from './lab-utils';

// ----------------------------------------------------------------------
// P02 — Create laboratory order. The selection survives switching tabs; the server re-checks
// everything (patient, lab link, tests) on submit.

const MAX_ITEMS = 25;
const NO_LAB = 'none';

export default function NewOrderDialog({ open, onClose, uspId, patientName, appointmentId, onCreated }) {
  const { t } = useTranslate();
  const { isAr, name } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();

  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 300);
  const [selected, setSelected] = useState(new Map()); // id -> test
  const [labId, setLabId] = useState(NO_LAB);
  const [priority, setPriority] = useState('routine');
  const [notes, setNotes] = useState('');
  const [whatsapp, setWhatsapp] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  // One key per order attempt: a retry after a network error re-sends the same key, so the
  // server answers with the order it already created instead of making a second one.
  const [idemKey, setIdemKey] = useState(newIdempotencyKey);

  const catalog = useLabCatalog(
    open && tab === 'all' ? { q: debounced, group, page, limit: 20 } : null
  );
  const groups = useLabCatalogGroups();
  const favorites = useLabTestFavorites();
  const mostUsed = useLabMostUsed();
  const labs = useOrderableLabs();

  useEffect(() => {
    if (open) {
      setSelected(new Map());
      setLabId(NO_LAB);
      setPriority('routine');
      setNotes('');
      setWhatsapp(false);
      setError('');
      setTab('all');
      setSearch('');
      setGroup('');
      setPage(1);
      setIdemKey(newIdempotencyKey());
    }
  }, [open]);

  useEffect(() => setPage(1), [debounced, group]);

  // Pick the starred lab by default.
  useEffect(() => {
    if (open && labId === NO_LAB) {
      const fav = (labs.data || []).find((l) => l.favorite);
      if (fav) setLabId(fav._id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, labs.data]);

  const favoriteIds = useMemo(
    () => new Set((favorites.data || []).map((f) => f.medical_analysis?._id)),
    [favorites.data]
  );

  const rows = useMemo(() => {
    if (tab === 'favorites') {
      return (favorites.data || []).map((f) => ({ ...f.medical_analysis, unavailable: f.unavailable }));
    }
    if (tab === 'most_used') return mostUsed.data || [];
    return catalog.data?.rows || [];
  }, [tab, favorites.data, mostUsed.data, catalog.data]);

  const loading =
    (tab === 'all' && catalog.isLoading) ||
    (tab === 'favorites' && favorites.isLoading) ||
    (tab === 'most_used' && mostUsed.isLoading);

  const selectedLab = (labs.data || []).find((l) => l._id === labId);
  const whatsappAllowed = labId === NO_LAB || (selectedLab?.channels || []).includes('whatsapp');

  const toggle = (test) => {
    if (!test?._id || test.unavailable) return;
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(test._id)) next.delete(test._id);
      else if (next.size < MAX_ITEMS) next.set(test._id, test);
      else enqueueSnackbar(t('You can order up to 25 tests at once'), { variant: 'warning' });
      return next;
    });
  };

  const toggleFavorite = async (test) => {
    const on = !favoriteIds.has(test._id);
    try {
      await labApi.favoriteTest(test._id, on);
      favorites.refetch();
      catalog.refetch();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
    }
  };

  const toggleLabFavorite = async (lab) => {
    try {
      await labApi.favoriteLab(lab._id, !lab.favorite);
      labs.refetch();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
    }
  };

  const handleSubmit = async () => {
    setSending(true);
    setError('');
    try {
      const { data } = await labApi.createOrder(
        {
          unit_service_patient: uspId,
          appointment: appointmentId || undefined,
          lab_partner: labId === NO_LAB ? null : labId,
          priority,
          doctor_notes: notes,
          delivery_channels: whatsapp && whatsappAllowed ? ['internal', 'whatsapp'] : ['internal'],
          items: [...selected.keys()],
        },
        idemKey
      );
      enqueueSnackbar(t('Laboratory order sent'));
      onCreated?.(data);
      onClose();
    } catch (err) {
      // Keep the same key: pressing Send again cannot create a duplicate.
      setError(labErrorMessage(err, isAr));
    } finally {
      setSending(false);
    }
  };

  const total = catalog.data?.total || 0;
  const pages = Math.ceil(total / 20);

  return (
    <Dialog open={open} onClose={sending ? undefined : onClose} fullWidth maxWidth="lg">
      <DialogTitle>
        {t('New laboratory order')}
        {patientName && (
          <Typography variant="body2" color="text.secondary">
            {patientName}
          </Typography>
        )}
      </DialogTitle>

      <DialogContent dividers>
        <Grid container spacing={3}>
          {/* ---- catalogue ---- */}
          <Grid item xs={12} md={7}>
            <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ mb: 2 }}>
              <Tab value="all" label={t('All tests')} />
              <Tab
                value="favorites"
                label={`${t('My favorites')}${favorites.data?.length ? ` (${favorites.data.length})` : ''}`}
              />
              <Tab value="most_used" label={t('Most used')} />
            </Tabs>

            {tab === 'all' && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
                <TextField
                  size="small"
                  fullWidth
                  autoFocus
                  placeholder={t('Search by name or code')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <Iconify icon="eva:search-fill" sx={{ mr: 1, color: 'text.disabled' }} />
                    ),
                  }}
                />
                <TextField
                  select
                  size="small"
                  label={t('Department')}
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                  sx={{ minWidth: 200 }}
                >
                  <MenuItem value="">{t('All')}</MenuItem>
                  {(groups.data || []).map((g) => (
                    <MenuItem key={g} value={g}>
                      {g}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
            )}

            <Box
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1.5,
                minHeight: 320,
                maxHeight: 420,
                overflowY: 'auto',
              }}
            >
              {loading && (
                <Stack alignItems="center" sx={{ py: 6 }}>
                  <CircularProgress size={24} />
                </Stack>
              )}
              {!loading && !rows.length && (
                <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                  {
                    {
                      all: t('No tests match your search'),
                      favorites: t('Star tests to keep them here'),
                      most_used: t('Tests you order often will appear here'),
                    }[tab]
                  }
                </Typography>
              )}
              {!loading &&
                rows.map((test) => {
                  const checked = selected.has(test._id);
                  return (
                    <Stack
                      key={test._id}
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      sx={{
                        px: 1,
                        py: 0.5,
                        borderBottom: '1px dashed',
                        borderColor: 'divider',
                        opacity: test.unavailable ? 0.5 : 1,
                        bgcolor: checked ? 'action.selected' : 'transparent',
                      }}
                    >
                      <Checkbox
                        checked={checked}
                        disabled={test.unavailable}
                        onChange={() => toggle(test)}
                        inputProps={{ 'aria-label': name(test) }}
                      />
                      <Box sx={{ flexGrow: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => toggle(test)}>
                        <Typography variant="body2" noWrap>
                          {test.unavailable ? t('No longer available') : name(test)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {[test.medical_analysis_group, test.code && `#${test.code}`, test.count && `${t('ordered')} ${test.count}×`]
                            .filter(Boolean)
                            .join(' · ')}
                        </Typography>
                      </Box>
                      <Tooltip title={favoriteIds.has(test._id) ? t('Remove from favorites') : t('Add to favorites')}>
                        <IconButton
                          onClick={() => toggleFavorite(test)}
                          aria-label={favoriteIds.has(test._id) ? t('Remove from favorites') : t('Add to favorites')}
                        >
                          <Iconify
                            icon={favoriteIds.has(test._id) ? 'eva:star-fill' : 'eva:star-outline'}
                            sx={{ color: favoriteIds.has(test._id) ? 'warning.main' : 'text.disabled' }}
                          />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  );
                })}
            </Box>

            {tab === 'all' && pages > 1 && (
              <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1} sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  {page} / {pages}
                </Typography>
                <IconButton size="small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <Iconify icon={isAr ? 'eva:arrow-ios-forward-fill' : 'eva:arrow-ios-back-fill'} />
                </IconButton>
                <IconButton size="small" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                  <Iconify icon={isAr ? 'eva:arrow-ios-back-fill' : 'eva:arrow-ios-forward-fill'} />
                </IconButton>
              </Stack>
            )}
          </Grid>

          {/* ---- order ---- */}
          <Grid item xs={12} md={5}>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Selected tests')} ({selected.size}/{MAX_ITEMS})
                </Typography>
                {!selected.size ? (
                  <Typography variant="body2" color="text.secondary">
                    {t('Choose tests from the list')}
                  </Typography>
                ) : (
                  <Stack direction="row" flexWrap="wrap" gap={1}>
                    {[...selected.values()].map((test) => (
                      <Chip key={test._id} label={name(test)} onDelete={() => toggle(test)} size="small" />
                    ))}
                  </Stack>
                )}
              </Box>

              <Divider />

              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Laboratory')}
                </Typography>
                <RadioGroup value={labId} onChange={(e) => setLabId(e.target.value)}>
                  {(labs.data || []).map((lab) => (
                    <Stack key={lab._id} direction="row" alignItems="center">
                      <FormControlLabel
                        value={lab._id}
                        control={<Radio size="small" />}
                        label={name(lab)}
                        sx={{ flexGrow: 1 }}
                      />
                      <IconButton
                        size="small"
                        onClick={() => toggleLabFavorite(lab)}
                        aria-label={lab.favorite ? t('Remove from favorites') : t('Add to favorites')}
                      >
                        <Iconify
                          icon={lab.favorite ? 'eva:star-fill' : 'eva:star-outline'}
                          sx={{ color: lab.favorite ? 'warning.main' : 'text.disabled' }}
                        />
                      </IconButton>
                    </Stack>
                  ))}
                  <FormControlLabel
                    value={NO_LAB}
                    control={<Radio size="small" />}
                    label={t('No partner lab (the result will be uploaded)')}
                  />
                </RadioGroup>
                {!labs.isLoading && !labs.data?.length && (
                  <Typography variant="caption" color="text.secondary">
                    {t('Your clinic has no partner labs yet. An admin can add them under Partner labs.')}
                  </Typography>
                )}
              </Box>

              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Priority')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={priority}
                  onChange={(e, v) => v && setPriority(v)}
                >
                  <ToggleButton value="routine">{t('Routine')}</ToggleButton>
                  <ToggleButton value="urgent" color="error">
                    {t('Urgent')}
                  </ToggleButton>
                </ToggleButtonGroup>
              </Box>

              <TextField
                label={t('Notes for the lab')}
                multiline
                minRows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                inputProps={{ maxLength: 2000 }}
              />

              <FormControlLabel
                control={
                  <Checkbox
                    checked={whatsapp && whatsappAllowed}
                    disabled={!whatsappAllowed}
                    onChange={(e) => setWhatsapp(e.target.checked)}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('Also alert by WhatsApp')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('A short message asking them to log in. No results or test names are sent.')}
                    </Typography>
                  </Box>
                }
              />

              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </Grid>
        </Grid>
      </DialogContent>

      <DialogActions>
        <Button color="inherit" onClick={onClose} disabled={sending}>
          {t('Cancel')}
        </Button>
        <LoadingButton
          variant="contained"
          loading={sending}
          disabled={!selected.size}
          onClick={handleSubmit}
          startIcon={<Iconify icon="solar:test-tube-bold" />}
        >
          {t('Send order')}
        </LoadingButton>
      </DialogActions>
    </Dialog>
  );
}

NewOrderDialog.propTypes = {
  open: PropTypes.bool,
  onClose: PropTypes.func,
  uspId: PropTypes.string,
  patientName: PropTypes.string,
  appointmentId: PropTypes.string,
  onCreated: PropTypes.func,
};
