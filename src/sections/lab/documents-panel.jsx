import PropTypes from 'prop-types';
import { useRef, useState } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  LinearProgress,
} from '@mui/material';

import { fDateTime } from 'src/utils/format-time';

import { useTranslate } from 'src/locales';
import { labApi, labErrorMessage } from 'src/api/lab';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import { PanelCard } from 'src/components/panel-card';
import { useSnackbar } from 'src/components/snackbar';

import { useLabNames } from './lab-utils';
import ReasonDialog from './reason-dialog';
import LabStatusLabel from './lab-status-label';

// ----------------------------------------------------------------------
// Files on an order (lab report PDFs, outside results). Private: opened through the API only.
// A file from the lab or the patient waits for the clinic's review; reviewing a file is not
// verifying a result.

const MAX_BYTES = 15 * 1024 * 1024;
const ACCEPT = 'application/pdf,image/jpeg,image/png';
const UPLOADER_LABEL = { lab: 'Lab', doctor: 'Clinic', patient: 'Patient' };

export default function DocumentsPanel({ party, order, documents, canUpload, hasPatientAccount, onChanged }) {
  const { t } = useTranslate();
  const { isAr, itemName } = useLabNames();
  const { enqueueSnackbar } = useSnackbar();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [item, setItem] = useState('');
  const [sourceNote, setSourceNote] = useState('');
  const [progress, setProgress] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [busy, setBusy] = useState('');

  const act = async (key, fn, success) => {
    setBusy(key);
    try {
      await fn();
      if (success) enqueueSnackbar(success);
      onChanged();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
      throw err;
    } finally {
      setBusy('');
    }
  };

  const pick = (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    if (!ACCEPT.split(',').includes(chosen.type)) {
      enqueueSnackbar(t('Only PDF, JPG or PNG files are allowed'), { variant: 'error' });
      return;
    }
    if (chosen.size > MAX_BYTES) {
      enqueueSnackbar(t('The file is larger than 15 MB'), { variant: 'error' });
      return;
    }
    setItem('');
    setSourceNote('');
    setFile(chosen);
  };

  const upload = async () => {
    setProgress(0);
    try {
      await labApi.uploadDocument(order._id, file, { item, sourceNote }, (ev) =>
        setProgress(ev.total ? Math.round((ev.loaded / ev.total) * 100) : 0)
      );
      enqueueSnackbar(t('File uploaded'));
      setFile(null);
      onChanged();
    } catch (err) {
      enqueueSnackbar(labErrorMessage(err, isAr), { variant: 'error' });
    } finally {
      setProgress(null);
    }
  };

  const open = async (doc) => {
    try {
      await labApi.openDocument(doc._id);
    } catch (err) {
      enqueueSnackbar(t('Could not open the file'), { variant: 'error' });
    }
  };

  return (
    <PanelCard
      icon="solar:document-bold-duotone"
      title={t('Files')}
      action={
        canUpload && (
          <>
            <Button size="small" variant="outlined" onClick={() => inputRef.current?.click()} startIcon={<Iconify icon="solar:upload-bold" />}>
              {party === 'patient' ? t('Upload my result') : t('Upload file')}
            </Button>
            <input ref={inputRef} type="file" accept={ACCEPT} hidden onChange={pick} />
          </>
        )
      }
    >
      {!documents.length ? (
        <Typography variant="body2" color="text.secondary">
          {t('No files yet.')}
        </Typography>
      ) : (
        <Stack divider={<Box sx={{ borderTop: '1px dashed', borderColor: 'divider' }} />}>
          {documents.map((doc) => (
            <Stack key={doc._id} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
              <Iconify
                icon={doc.mime_type === 'application/pdf' ? 'vscode-icons:file-type-pdf2' : 'solar:gallery-bold-duotone'}
                width={32}
              />
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography variant="body2" noWrap>
                  {doc.original_name || t('File')}
                </Typography>
                <Typography variant="caption" color="text.secondary" component="div">
                  {t(UPLOADER_LABEL[doc.uploader_role])} · {fDateTime(doc.created_at)}
                  {doc.item ? ` · ${itemName(order.items.find((i) => i._id === doc.item))}` : ''}
                </Typography>
                {doc.source_note && (
                  <Typography variant="caption" color="text.secondary" component="div">
                    {t('Source')}: {doc.source_note}
                  </Typography>
                )}
                {doc.review_status === 'rejected' && doc.review_reason && (
                  <Typography variant="caption" color="error.main" component="div">
                    {t('Reason')}: {doc.review_reason}
                  </Typography>
                )}
              </Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <LabStatusLabel kind="document" status={doc.review_status} />
                {doc.released_to_patient && party === 'clinic' && <Label color="info">{t('Shared with patient')}</Label>}
                <Button size="small" onClick={() => open(doc)} startIcon={<Iconify icon="solar:eye-bold" />}>
                  {t('Open')}
                </Button>
                {party === 'clinic' && doc.review_status === 'pending_review' && (
                  <>
                    <LoadingButton
                      size="small"
                      color="success"
                      loading={busy === `acc-${doc._id}`}
                      onClick={() => act(`acc-${doc._id}`, () => labApi.reviewDocument(doc._id, 'accepted'), t('File accepted for review')).catch(() => {})}
                    >
                      {t('Accept')}
                    </LoadingButton>
                    <Button size="small" color="error" onClick={() => setRejecting(doc)}>
                      {t('Reject')}
                    </Button>
                  </>
                )}
                {party === 'clinic' && doc.review_status === 'accepted' && !doc.released_to_patient && hasPatientAccount && (
                  <LoadingButton
                    size="small"
                    loading={busy === `rel-${doc._id}`}
                    onClick={() => act(`rel-${doc._id}`, () => labApi.releaseDocument(doc._id), t('Shared with the patient')).catch(() => {})}
                  >
                    {t('Share with patient')}
                  </LoadingButton>
                )}
              </Stack>
            </Stack>
          ))}
        </Stack>
      )}

      <Dialog open={!!file} onClose={progress === null ? () => setFile(null) : undefined} fullWidth maxWidth="xs">
        <DialogTitle>{t('Upload file')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" noWrap>
              {file?.name}
            </Typography>
            <TextField select size="small" label={t('Test (optional)')} value={item} onChange={(e) => setItem(e.target.value)}>
              <MenuItem value="">{t('Whole order')}</MenuItem>
              {(order.items || []).map((i) => (
                <MenuItem key={i._id} value={i._id}>
                  {itemName(i)}
                </MenuItem>
              ))}
            </TextField>
            {party !== 'lab' && (
              <TextField
                size="small"
                label={t('Where is this result from?')}
                placeholder={t('e.g. the name of the lab')}
                value={sourceNote}
                onChange={(e) => setSourceNote(e.target.value)}
                inputProps={{ maxLength: 500 }}
              />
            )}
            {party === 'patient' && (
              <Typography variant="caption" color="text.secondary">
                {t('Your doctor will review this file. It is not treated as a verified result.')}
              </Typography>
            )}
            {progress !== null && <LinearProgress variant="determinate" value={progress} />}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setFile(null)} disabled={progress !== null}>
            {t('Cancel')}
          </Button>
          <LoadingButton variant="contained" loading={progress !== null} onClick={upload}>
            {t('Upload')}
          </LoadingButton>
        </DialogActions>
      </Dialog>

      <ReasonDialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        required
        title={t('Reject file')}
        confirmLabel={t('Reject')}
        onConfirm={(reason) => act('reject', () => labApi.reviewDocument(rejecting._id, 'rejected', reason), t('File rejected'))}
      />
    </PanelCard>
  );
}

DocumentsPanel.propTypes = {
  party: PropTypes.string,
  order: PropTypes.object,
  documents: PropTypes.array,
  canUpload: PropTypes.bool,
  hasPatientAccount: PropTypes.bool,
  onChanged: PropTypes.func,
};
