import { Helmet } from 'react-helmet-async';

import LabPortalOrdersView from 'src/sections/lab/view/lab-portal-orders-view';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <>
      <Helmet>
        <title>Lab Orders</title>
      </Helmet>
      <LabPortalOrdersView />
    </>
  );
}
