import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { ApiError } from "./lib/api";
import { OrgProvider, useCan, useMe } from "./lib/session";
import { AppShell, NotFound } from "./layout/AppShell";
import { Toaster } from "./components/ui";
import { PageErrorBoundary } from "./components/ErrorBoundary";
import type { Permission } from "@shared/permissions";
import Login from "./pages/Login";
import { BokehMark } from "./components/Logo";

// Route-level code splitting: each module loads on first visit.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Leads = lazy(() => import("./pages/leads/Leads"));
const Customers = lazy(() => import("./pages/customers/Customers"));
const CustomerDetail = lazy(() => import("./pages/customers/CustomerDetail"));
const Bookings = lazy(() => import("./pages/bookings/Bookings"));
const BookingDetail = lazy(() => import("./pages/bookings/BookingDetail"));
const NewBooking = lazy(() => import("./pages/bookings/NewBooking"));
const Calendar = lazy(() => import("./pages/Calendar"));
const Galleries = lazy(() => import("./pages/galleries/Galleries"));
const GalleryDetail = lazy(() => import("./pages/galleries/GalleryDetail"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Finance = lazy(() => import("./pages/finance/Finance"));
const Quotations = lazy(() => import("./pages/quotations/Quotations"));
const QuoteBuilder = lazy(() => import("./pages/quotations/QuoteBuilder"));
const ImportData = lazy(() => import("./pages/ImportData"));
const Catalog = lazy(() => import("./pages/Catalog"));
const Team = lazy(() => import("./pages/Team"));
const Settings = lazy(() => import("./pages/Settings"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
// Public site (with its animation libraries) stays out of the app bundle.
const MarketingSite = lazy(() => import("./marketing"));
const MARKETING_PATHS = ["/", "/features", "/weddings", "/shoots", "/about"];

function FullScreenLoader({ label = "Loading workspace…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-ink-500">
      <BokehMark size={52} motion="loading" className="text-ink-900" label="Loading" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center text-ink-700">
      <BokehMark size={36} motion="loading" label="Loading" />
    </div>
  );
}

function RequireAuth() {
  const me = useMe();
  const location = useLocation();
  if (me.isLoading) return <FullScreenLoader />;
  if (me.error instanceof ApiError && me.error.status === 401) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (me.error) return <FullScreenLoader label="Can't reach the server — is the API running?" />;
  return <Outlet />;
}

function OrgGate() {
  const { data: me } = useMe();
  if (!me!.memberships.length) return <Navigate to="/onboarding" replace />;
  return (
    <OrgProvider me={me!} fallback={<FullScreenLoader />}>
      <Outlet />
    </OrgProvider>
  );
}

/** Hides routes the member has no permission for (the API enforces it too). */
function Guard({ perm, children }: { perm: Permission; children: ReactNode }) {
  const can = useCan();
  if (!can(perm)) return <Navigate to={can("dashboard.view") ? "/dashboard" : "/bookings"} replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <>
      <Suspense fallback={<FullScreenLoader />}>
        <Routes>
          <Route element={<MarketingSite />}>
            {MARKETING_PATHS.map((p) => <Route key={p} path={p} element={null} />)}
          </Route>
          <Route path="/login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route path="/onboarding" element={<Onboarding />} />
            <Route element={<OrgGate />}>
              <Route element={<AppShell />}>
                <Route element={<PageErrorBoundary><Suspense fallback={<PageLoader />}><Outlet /></Suspense></PageErrorBoundary>}>
                  <Route path="/dashboard" element={<Guard perm="dashboard.view"><Dashboard /></Guard>} />
                  <Route path="/leads" element={<Guard perm="leads.read"><Leads /></Guard>} />
                  <Route path="/customers" element={<Guard perm="customers.read"><Customers /></Guard>} />
                  <Route path="/customers/:id" element={<Guard perm="customers.read"><CustomerDetail /></Guard>} />
                  <Route path="/bookings" element={<Guard perm="bookings.read"><Bookings /></Guard>} />
                  <Route path="/bookings/new" element={<Guard perm="bookings.create"><NewBooking /></Guard>} />
                  <Route path="/bookings/:id" element={<Guard perm="bookings.read"><BookingDetail /></Guard>} />
                  <Route path="/calendar" element={<Guard perm="bookings.read"><Calendar /></Guard>} />
                  <Route path="/galleries" element={<Guard perm="media.read"><Galleries /></Guard>} />
                  <Route path="/galleries/:id" element={<Guard perm="media.read"><GalleryDetail /></Guard>} />
                  <Route path="/tasks" element={<Guard perm="tasks.read"><Tasks /></Guard>} />
                  <Route path="/quotations" element={<Guard perm="quotations.read"><Quotations /></Guard>} />
                  <Route path="/quotations/new" element={<Guard perm="quotations.manage"><QuoteBuilder /></Guard>} />
                  <Route path="/quotations/:id" element={<Guard perm="quotations.read"><QuoteBuilder /></Guard>} />
                  <Route path="/finance" element={<Guard perm="finance.read"><Finance /></Guard>} />
                  <Route path="/import" element={<Guard perm="data.import"><ImportData /></Guard>} />
                  <Route path="/catalog" element={<Guard perm="catalog.read"><Catalog /></Guard>} />
                  <Route path="/team" element={<Guard perm="branches.read"><Team /></Guard>} />
                  <Route path="/settings" element={<Guard perm="organization.settings.manage"><Settings /></Guard>} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Route>
            </Route>
          </Route>
        </Routes>
      </Suspense>
      <Toaster />
    </>
  );
}
