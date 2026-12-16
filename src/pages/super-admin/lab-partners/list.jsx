import { Helmet } from 'react-helmet-async';

import LabPartnersView from 'src/sections/lab/view/lab-partners-view';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <>
      <Helmet>
        <title>Partner Labs</title>
      </Helmet>
      <LabPartnersView />
    </>
  );
}
