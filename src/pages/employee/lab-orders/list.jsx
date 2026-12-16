import { Helmet } from 'react-helmet-async';

import ClinicLabOrdersView from 'src/sections/lab/view/clinic-lab-orders-view';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <>
      <Helmet>
        <title>Lab Orders</title>
      </Helmet>
      <ClinicLabOrdersView />
    </>
  );
}
