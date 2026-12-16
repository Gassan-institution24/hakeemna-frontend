import { Helmet } from 'react-helmet-async';

import MyLabOrdersView from 'src/sections/lab/view/my-lab-orders-view';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <>
      <Helmet>
        <title>My Lab Tests</title>
      </Helmet>
      <MyLabOrdersView />
    </>
  );
}
