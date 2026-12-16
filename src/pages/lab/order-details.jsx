import { Helmet } from 'react-helmet-async';

import { paths } from 'src/routes/paths';
import { useParams } from 'src/routes/hooks';

import LabOrderDetails from 'src/sections/lab/lab-order-details';

// ----------------------------------------------------------------------

export default function Page() {
  const { id } = useParams();
  return (
    <>
      <Helmet>
        <title>Lab Order</title>
      </Helmet>
      <LabOrderDetails id={id} backHref={paths.lab.portalOrders} />
    </>
  );
}
