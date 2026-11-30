import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { useReactToPrint } from 'react-to-print';
import { useRef, useState, useEffect, useCallback } from 'react';

import Tab from '@mui/material/Tab';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import { alpha } from '@mui/material/styles';
import { ListItemText } from '@mui/material';
import Container from '@mui/material/Container';
import TableBody from '@mui/material/TableBody';
import IconButton from '@mui/material/IconButton';
import useMediaQuery from '@mui/material/useMediaQuery';
import TableContainer from '@mui/material/TableContainer';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';
import { useRouter, useSearchParams } from 'src/routes/hooks';

import { useBoolean } from 'src/hooks/use-boolean';

import { useGetMedicines } from 'src/api';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import Scrollbar from 'src/components/scrollbar';
import { ConfirmDialog } from 'src/components/custom-dialog';
// import { useSettingsContext } from 'src/components/settings';
import { LoadingScreen } from 'src/components/loading-screen';
import CustomBreadcrumbs from 'src/components/custom-breadcrumbs';
import {
  useTable,
  TableNoData,
  TableHeadCustom,
  TableSelectedAction,
  TablePaginationCustom,
} from 'src/components/table'; /// edit
import { useDebounce } from 'src/hooks/use-debounce';

import { fDate } from 'src/utils/format-time';
import axiosInstance, { endpoints } from 'src/utils/axios';

import CustomPopover from 'src/components/custom-popover';

import TableDetailRow from '../medicines/table-details-row'; /// edit
import MobileRow from '../../mobile-row';
import TableDetailToolbar from '../table-details-toolbar';
import TableDetailFiltersResult from '../table-details-filters-result';
import MedicinesImport, { MEDICINE_TEMPLATE_FIELDS } from '../medicines/medicines-import';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
  { id: 'code', label: 'Code' },
  { id: 'trade_name', label: 'Trade name' },
  { id: 'scientific_name', label: 'Scientific name' },
  { id: 'family', label: 'Family' },
  { id: 'status', label: 'Status' },
  { id: 'country', label: 'Country' },
  { id: 'ATCCODE', label: 'ATCCODE' },
  { id: 'Jordan_Sequence', label: 'Jordan seq.' },
  { id: 'Concentration_source', label: 'Concentration' },
  { id: 'Rational_Dosage_Form', label: 'Dosage form' },
  { id: 'Package', label: 'Package' },
  { id: 'Medical_Specialty_EN', label: 'Specialty' },
  { id: '', width: 88 },
];

const defaultFilters = {
  name: '',
  status: 'active',
};

// ----------------------------------------------------------------------
const STATUS_OPTIONS = [
  // { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

export default function MedicinesTableView() {
  /// edit
  const table = useTable({ defaultOrderBy: 'trade_name' });

  const componentRef = useRef();

  const isMobile = useMediaQuery('(max-width: 899px)');
  const [ddlAnchorEl, setDdlAnchorEl] = useState(null);
  const [ddlRow, setDdlRow] = useState(null);
  const ddlOpen = Boolean(ddlAnchorEl);
  const [detailsAnchorEl, setDetailsAnchorEl] = useState(null);
  const [detailsRow, setDetailsRow] = useState(null);

  const detailsOpen = Boolean(detailsAnchorEl);

  const confirmActivate = useBoolean();
  const confirmInactivate = useBoolean();

  // const settings = useSettingsContext();

  const router = useRouter();

  const [filters, setFilters] = useState(defaultFilters);

  const nameDebounse = useDebounce(filters.name);

  const { medicinesData, lengths, loading, refetch } = useGetMedicines({
    page: table.page || 0,
    sortBy: table.orderBy || 'trade_name',
    rowsPerPage: table.rowsPerPage || 10,
    order: table.order || 'asc',
    search: nameDebounse,
  });

  const searchParams = useSearchParams();

  const upload_record = searchParams.get('upload_record');

  useEffect(() => {
    if (upload_record) {
      setFilters((prev) => ({ ...prev, name: upload_record }));
    }
  }, [upload_record]);

  // const dataInPage = medicinesData.slice(
  //   table.page * table.rowsPerPage,
  //   table.page * table.rowsPerPage + table.rowsPerPage
  // );

  const canReset = !!filters?.name || filters.status !== 'active';

  const notFound = (!medicinesData.length && canReset) || !medicinesData.length;

  const printHandler = useReactToPrint({
    content: () => componentRef.current,
  });

  // Exports the whole medicines table with the import template's columns, so the file can be
  // edited and imported back.
  const handleDownload = async () => {
    const { data: all } = await axiosInstance.get(endpoints.medicines.all, {
      params: { rowsPerPage: 100000, page: 0, populate: 'country family side_effects' },
    });
    const nameOf = (v) => (v && typeof v === 'object' ? v.name_english || v.name_arabic || '' : '');
    const excelBody = (all?.Medicines || []).map((m) =>
      Object.fromEntries([
        ['code', m.code],
        ...MEDICINE_TEMPLATE_FIELDS.map((f) => {
          if (f === 'country' || f === 'family') return [f, nameOf(m[f])];
          if (f === 'side_effects') return [f, (m.side_effects || []).map(nameOf).join(', ')];
          return [f, m[f] ?? ''];
        }),
      ])
    );
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelBody);
    XLSX.utils.book_append_sheet(wb, ws, 'medicines');
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    saveAs(data, 'medicinesTable.xlsx'); /// edit
  };
  const handleActivate = useCallback(
    async (id) => {
      await axiosInstance.patch(`${endpoints.medicines.one(id)}/updatestatus`, {
        status: 'active',
      });
      refetch();
    },
    [refetch]
  );
  const handleInactivate = useCallback(
    async (id) => {
      await axiosInstance.patch(`${endpoints.medicines.one(id)}/updatestatus`, {
        status: 'inactive',
      });
      refetch();
    },
    [refetch]
  );

  const handleActivateRows = useCallback(async () => {
    axiosInstance.patch(`${endpoints.medicines.all}/updatestatus`, {
      status: 'active',
      ids: table.selected,
    });
    refetch();
  }, [refetch, table.selected]);

  const handleInactivateRows = useCallback(async () => {
    axiosInstance.patch(`${endpoints.medicines.all}/updatestatus`, {
      status: 'inactive',
      ids: table.selected,
    });
    refetch();
  }, [table, refetch]);

  const handleFilters = useCallback(
    (name, value) => {
      table.onResetPage();
      setFilters((prevState) => ({
        ...prevState,
        [name]: value,
      }));
    },
    [table]
  );

  const handleEditRow = useCallback(
    (id) => {
      router.push(paths.superadmin.tables.medicines.edit(id)); /// edit
    },
    [router]
  );

  const handleResetFilters = useCallback(() => {
    setFilters(defaultFilters);
  }, []);

  // const handleViewRow = useCallback(
  //   (id) => {
  //     router.push(paths.dashboard.order.details(id));
  //   },
  //   [router]
  // );
  const handleFilterStatus = useCallback(
    (event, newValue) => {
      handleFilters('status', newValue);
    },
    [handleFilters]
  );

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <>
      <Container maxWidth="xl">
        <CustomBreadcrumbs
          heading="Medicines" /// edit
          links={[
            {
              name: 'dashboard',
              href: paths.superadmin.root,
            },
            {
              name: 'Tables',
              href: paths.superadmin.tables.list,
            },
            { name: 'Medicines' }, /// edit
          ]}
          action={
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <MedicinesImport onImported={refetch} />
              <Button
                component={RouterLink}
                href={paths.superadmin.tables.medicines.new} /// edit
                variant="contained"
                startIcon={<Iconify icon="mingcute:add-line" />}
              >
                New Medicine
              </Button>
            </Box>
          }
          sx={{
            mb: { xs: 3, md: 5 },
          }}
        />

        <Card>
          <Tabs
            value={filters.status}
            onChange={handleFilterStatus}
            sx={{
              px: 2.5,
              boxShadow: (theme) => `inset 0 -2px 0 0 ${alpha(theme.palette.grey[500], 0.08)}`,
            }}
          >
            {STATUS_OPTIONS.map((tab, idx) => (
              <Tab
                key={idx}
                iconPosition="end"
                value={tab.value}
                label={tab.label}
                icon={
                  <Label
                    variant={
                      ((tab.value === 'all' || tab.value === filters.status) && 'filled') || 'soft'
                    }
                    color={
                      (tab.value === 'active' && 'success') ||
                      (tab.value === 'inactive' && 'error') ||
                      'default'
                    }
                  >
                    {tab.value === 'all' && lengths?.AllCount}
                    {tab.value === 'active' && lengths?.ActiveCount}
                    {tab.value === 'inactive' && lengths?.InactiveCount}
                  </Label>
                }
              />
            ))}
          </Tabs>
          <TableDetailToolbar
            onPrint={printHandler}
            filters={filters}
            onFilters={handleFilters}
            onDownload={handleDownload}
            //
            canReset={canReset}
            onResetFilters={handleResetFilters}
          />

          {canReset && (
            <TableDetailFiltersResult
              filters={filters}
              onFilters={handleFilters}
              //
              onResetFilters={handleResetFilters}
              //
              results={medicinesData.length}
              sx={{ p: 2.5, pt: 0 }}
            />
          )}

          {isMobile ? (
            <>
              {medicinesData
                .slice(
                  table.page * table.rowsPerPage,
                  table.page * table.rowsPerPage + table.rowsPerPage
                )
                .map((row) => (
                  <MobileRow
                    key={row?._id}
                    fields={[
                      {
                        label: 'Code',
                        value: row.code,
                      },
                      {
                        label: 'Trade Name',
                        value: row?.trade_name,
                      },
                      {
                        label: 'Scientific Name',
                        value: row?.scientific_name,
                      },
                      { label: 'Family', value: row.family?.name_english },
                      {
                        label: 'Status',
                        value: (
                          <Label
                            variant="soft"
                            color={
                              (row.status === 'active' && 'success') ||
                              (row.status === 'inactive' && 'error') ||
                              'default'
                            }
                          >
                            {row.status}
                          </Label>
                        ),
                      },
                      { label: 'Country', value: row?.country?.name_english },
                      { label: 'ATCCODE', value: row.ATCCODE },
                    ]}
                    actions={[
                      {
                        label: row.status === 'active' ? 'Inactivate' : 'Activate',
                        icon: row.status === 'active' ? 'ic:baseline-pause' : 'bi:play-fill',
                        color: row.status === 'active' ? 'error.main' : 'success.main',
                        onClick:
                          row.status === 'active'
                            ? () => handleInactivate(row?._id)
                            : () => handleActivate(row?._id),
                      },
                      {
                        label: 'Edit',
                        icon: 'fluent:edit-32-filled',
                        onClick: () => handleEditRow(row?._id),
                      },
                      {
                        label: 'Details',
                        icon: 'gg:details-more',
                        onClick: (event) => {
                          setDetailsRow(row);
                          setDetailsAnchorEl(event.currentTarget);
                        },
                      },

                      {
                        label: 'DDL',
                        icon: 'carbon:data-quality-definition',
                        onClick: (event) => {
                          setDdlRow(row);
                          setDdlAnchorEl(event.currentTarget);
                        },
                      },
                    ]}
                  />
                ))}
            </>
          ) : (
            <TableContainer>
              <TableSelectedAction
                // dense={table.dense}
                numSelected={table.selected.length}
                rowCount={medicinesData.length}
                onSelectAllRows={(checked) =>
                  table.onSelectAllRows(
                    checked,
                    medicinesData.map((row, idx) => row?._id)
                  )
                }
                action={
                  <>
                    {medicinesData
                      .filter((row) => table.selected.includes(row?._id))
                      .some((data) => data.status === 'inactive') ? (
                      <Tooltip title="Activate all">
                        <IconButton color="primary" onClick={confirmActivate.onTrue}>
                          <Iconify icon="codicon:run-all" />
                        </IconButton>
                      </Tooltip>
                    ) : (
                      <Tooltip title="Inactivate all">
                        <IconButton color="error" onClick={confirmInactivate.onTrue}>
                          <Iconify icon="iconoir:pause-solid" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </>
                }
                color={
                  medicinesData
                    .filter((row) => table.selected.includes(row?._id))
                    .some((data) => data.status === 'inactive')
                    ? 'primary'
                    : 'error'
                }
              />

              <Scrollbar>
                <Table ref={componentRef} size={table.dense ? 'small' : 'medium'}>
                  <TableHeadCustom
                    order={table.order}
                    orderBy={table.orderBy}
                    headLabel={TABLE_HEAD}
                    rowCount={medicinesData.length}
                    numSelected={table.selected.length}
                    onSort={table.onSort}
                    onSelectAllRows={(checked) =>
                      table.onSelectAllRows(
                        checked,
                        medicinesData.map((row, idx) => row?._id)
                      )
                    }
                  />

                  <TableBody>
                    {medicinesData.map((row, idx) => (
                      <TableDetailRow
                        key={idx}
                        row={row}
                        filters={filters}
                        setFilters={setFilters}
                        selected={table.selected.includes(row?._id)}
                        onSelectRow={() => table.onSelectRow(row?._id)}
                        onActivate={() => handleActivate(row?._id)}
                        onInactivate={() => handleInactivate(row?._id)}
                        onEditRow={() => handleEditRow(row?._id)}
                      />
                    ))}
                    <TableNoData notFound={notFound} />
                  </TableBody>
                </Table>
              </Scrollbar>
            </TableContainer>
          )}

          <TablePaginationCustom
            count={lengths?.AllCount}
            page={table.page}
            rowsPerPage={table.rowsPerPage}
            onPageChange={table.onChangePage}
            onRowsPerPageChange={table.onChangeRowsPerPage}
            //
            dense={table.dense}
            onChangeDense={table.onChangeDense}
          />
        </Card>
      </Container>

      <ConfirmDialog
        open={confirmInactivate.value}
        onClose={confirmInactivate.onFalse}
        title="Inactivate"
        content={
          <>
            Are you sure want to Inactivate <strong> {table.selected.length} </strong> items?
          </>
        }
        action={
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              handleInactivateRows();
              confirmInactivate.onFalse();
            }}
          >
            Inactivate
          </Button>
        }
      />
      <ConfirmDialog
        open={confirmActivate.value}
        onClose={confirmActivate.onFalse}
        title="Activate"
        content={
          <>
            Are you sure want to Activate <strong> {table.selected.length} </strong> items?
          </>
        }
        action={
          <Button
            variant="contained"
            color="primary"
            onClick={() => {
              handleActivateRows();
              confirmActivate.onFalse();
            }}
          >
            Activate
          </Button>
        }
      />
      <CustomPopover
        open={ddlOpen}
        onClose={() => setDdlAnchorEl(null)}
        anchorEl={ddlAnchorEl}
        arrow="right-top"
        sx={{
          padding: 2,
          fontSize: '14px',
          minWidth: 260,
        }}
      >
        {ddlRow && (
          <>
            <Box sx={{ fontWeight: 600 }}>Creation Time:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>
              <ListItemText
                primary={fDate(ddlRow.created_at, 'dd MMMMMMMM yyyy')}
                secondary={fDate(ddlRow.created_at, 'p')}
                primaryTypographyProps={{ typography: 'body2', noWrap: true }}
                secondaryTypographyProps={{
                  component: 'span',
                  typography: 'caption',
                }}
              />
            </Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>created by:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>{ddlRow.user_creation?.email}</Box>

            <Box sx={{ pt: 1, fontWeight: 600 }}>created by IP:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>
              {ddlRow.ip_address_user_creation}
            </Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>Editing Time:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>
              <ListItemText
                primary={fDate(ddlRow.updated_at, 'dd MMMMMMMM yyyy')}
                secondary={fDate(ddlRow.updated_at, 'p')}
                primaryTypographyProps={{ typography: 'body2', noWrap: true }}
                secondaryTypographyProps={{
                  component: 'span',
                  typography: 'caption',
                }}
              />
            </Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>Editor:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>
              {ddlRow.user_modification?.email}
            </Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>Editor IP:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray', fontWeight: '400' }}>
              {ddlRow.ip_address_user_modification}
            </Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>Modifications No: {ddlRow.modifications_nums}</Box>
          </>
        )}
      </CustomPopover>
      <CustomPopover
        open={detailsOpen}
        onClose={() => setDetailsAnchorEl(null)}
        anchorEl={detailsAnchorEl}
        arrow="right-top"
         sx={{
          padding: 2,
          fontSize: '14px',
          minWidth: 260,
        }}
      >
        {detailsRow && (
          <>
            <Box sx={{ fontWeight: 600 }}>Agent:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>{detailsRow.agent}</Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>Packaging:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>{detailsRow.packaging}</Box>

            <Box sx={{ pt: 1, fontWeight: 600 }}>Price:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>{detailsRow.price_1}</Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>Price2:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>{detailsRow.price_2}</Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>Barcode:</Box>
            <Box sx={{ pb: 1, borderBottom: '1px solid gray' }}>{detailsRow.barcode}</Box>
            <Box sx={{ pt: 1, fontWeight: 600 }}>Side Effects:</Box>
            {detailsRow.side_effects?.map((one, idx) => (
              <Box sx={{ pb: 1 }}>{one?.name_english}</Box>
            ))}
          </>
        )}
      </CustomPopover>
    </>
  );
}
