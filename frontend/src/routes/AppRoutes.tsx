import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ProtectedRoute, GuestOnlyRoute, AdminRoute, PublicOnlyRoute } from './ProtectedRoute'
import { AppLayout } from '@/components/layout/AppLayout'
import { Login } from '@/pages/Login'
import { Register } from '@/pages/Register'
import { ForgotPassword } from '@/pages/ForgotPassword'
import { ResetPassword } from '@/pages/ResetPassword'
import { PublicTrackingPage } from '@/pages/PublicTrackingPage'
import { GuestLandingPage } from '@/pages/GuestLandingPage'
import { Dashboard } from '@/pages/Dashboard'
import { OrdersPage } from '@/pages/OrdersPage'
import { OrderDetailPage } from '@/pages/OrderDetailPage'
import { InvoicesPage } from '@/pages/InvoicesPage'
import { ShipmentsPage } from '@/pages/ShipmentsPage'
import { CustomersPage } from '@/pages/CustomersPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { CategoriesPage } from '@/pages/CategoriesPage'
import { InventoryPage } from '@/pages/InventoryPage'
import { DeliveryMapPage } from '@/pages/DeliveryMapPage'
import { WorkflowGuidePage } from '@/pages/WorkflowGuidePage'
import { TenantModulesSettingsPage } from '@/pages/TenantModulesSettingsPage'
import { TenantEInvoiceSettingsPage } from '@/pages/TenantEInvoiceSettingsPage'
import { ReportsPage } from '@/pages/ReportsPage'
import { AdminTenantRequestsPage } from '@/pages/AdminTenantRequestsPage'
import { AdminSecurityPage } from '@/pages/AdminSecurityPage'

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public auth routes */}
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <Register />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <PublicOnlyRoute>
              <ForgotPassword />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/reset-password"
          element={
            <PublicOnlyRoute allowPasswordRecovery>
              <ResetPassword />
            </PublicOnlyRoute>
          }
        />

        {/* Public shipment tracking route (no auth required) */}
        <Route path="/track/:token" element={<PublicTrackingPage />} />

        {/* Guest onboarding route */}
        <Route
          path="/onboarding"
          element={
            <GuestOnlyRoute>
              <GuestLandingPage />
            </GuestOnlyRoute>
          }
        />

        {/* Protected routes with layout (require tenant) */}
        <Route
          element={
            <ProtectedRoute requireTenant={true}>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/workflow" element={<WorkflowGuidePage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/create" element={<Navigate to="/orders" replace />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/shipments" element={<ShipmentsPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/delivery-map" element={<DeliveryMapPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings/modules" element={<TenantModulesSettingsPage />} />
          <Route path="/settings/einvoice" element={<TenantEInvoiceSettingsPage />} />
          
          {/* Admin routes */}
          <Route
            path="/admin/tenant-requests"
            element={
              <AdminRoute>
                <AdminTenantRequestsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/security"
            element={
              <AdminRoute>
                <AdminSecurityPage />
              </AdminRoute>
            }
          />
        </Route>

        {/* Redirect root to dashboard */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        
        {/* Catch all - redirect to dashboard */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
