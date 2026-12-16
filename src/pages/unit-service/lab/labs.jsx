import { Helmet } from 'react-helmet-async';

import ClinicLabsView from 'src/sections/lab/view/clinic-labs-view';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <>
      <Helmet>
        <title>Partner Labs</title>
      </Helmet>
      <ClinicLabsView />
    </>
  );
}
