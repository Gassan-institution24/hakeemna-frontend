import PropTypes from 'prop-types';

import { useTranslate } from 'src/locales';

import Label from 'src/components/label';

import { ORDER_STATUS, REPORT_STATUS, DOCUMENT_STATUS } from './lab-utils';

// ----------------------------------------------------------------------

const MAPS = { order: ORDER_STATUS, report: REPORT_STATUS, document: DOCUMENT_STATUS };

export default function LabStatusLabel({ status, kind = 'order', sx }) {
  const { t } = useTranslate();
  const entry = MAPS[kind]?.[status];
  if (!entry) return null;
  return (
    <Label color={entry.color} sx={sx}>
      {t(entry.label)}
    </Label>
  );
}

LabStatusLabel.propTypes = {
  status: PropTypes.string,
  kind: PropTypes.oneOf(['order', 'report', 'document']),
  sx: PropTypes.object,
};

export function PriorityLabel({ priority }) {
  const { t } = useTranslate();
  if (priority !== 'urgent') return null;
  return (
    <Label color="error" variant="filled">
      {t('Urgent')}
    </Label>
  );
}

PriorityLabel.propTypes = { priority: PropTypes.string };
