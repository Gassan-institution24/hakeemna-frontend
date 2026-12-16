import { lazy, Suspense } from 'react';
import { Outlet, Navigate } from 'react-router-dom';

import DashboardLayout from 'src/layouts/dashboard';
import { AuthGuard, RoleBasedGuard } from 'src/auth/guard';

import { LoadingScreen } from 'src/components/loading-screen';

// ----------------------------------------------------------------------
// Partner-lab portal (users with role 'lab'). The API limits every request to the user's own lab.

const LabOrdersPage = lazy(() => import('src/pages/lab/orders'));
const LabOrderDetailsPage = lazy(() => import('src/pages/lab/order-details'));

// ----------------------------------------------------------------------

export const labDashboardRoutes = [
  {
    path: 'dashboard/lab',
    element: (
      <AuthGuard>
        <RoleBasedGuard hasContent roles={['lab']}>
          <DashboardLayout>
            <Suspense fallback={<LoadingScreen />}>
              <Outlet />
            </Suspense>
          </DashboardLayout>
        </RoleBasedGuard>
      </AuthGuard>
    ),
    children: [
      { element: <Navigate to="orders" replace />, index: true },
      { path: 'orders', element: <LabOrdersPage /> },
      { path: 'orders/:id', element: <LabOrderDetailsPage /> },
    ],
  },
];
