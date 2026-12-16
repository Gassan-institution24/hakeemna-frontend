import { Helmet } from 'react-helmet-async';

import { useParams } from 'src/routes/hooks';

import LabPartnerDetailsView from 'src/sections/lab/view/lab-partner-details-view';

// ----------------------------------------------------------------------

export default function Page() {
  const { id } = useParams();
  return (
    <>
      <Helmet>
        <title>Partner Lab</title>
      </Helmet>
      <LabPartnerDetailsView id={id} />
    </>
  );
}
