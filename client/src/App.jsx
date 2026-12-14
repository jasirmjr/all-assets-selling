import { Routes, Route } from 'react-router';

import StoreLayout from './components/layout/StoreLayout';
import AdminLayout from './components/layout/AdminLayout';
import InfluencerLayout from './components/layout/InfluencerLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';

import Home from './pages/store/Home';
import ProductPage from './pages/store/ProductPage';
import OrderSuccess from './pages/store/OrderSuccess';
import FindDownloads from './pages/store/FindDownloads';

import AdminOverview from './pages/admin/Overview';
import AdminProducts from './pages/admin/Products';
import AdminInfluencers from './pages/admin/Influencers';
import AdminInfluencerDetail from './pages/admin/InfluencerDetail';
import AdminTracking from './pages/admin/Tracking';
import AdminCoupons from './pages/admin/Coupons';
import AdminOrders from './pages/admin/Orders';
import AdminPayouts from './pages/admin/Payouts';
import AdminActivity from './pages/admin/Activity';
import AdminTransactions from './pages/admin/Transactions';
import AdminAccount from './pages/admin/Account';
import AdminOffers from './pages/admin/Offers';
import AdminStatCards from './pages/admin/StatCardsAdmin';
import AdminAdLinks from './pages/admin/AdLinks';

import InfluencerOverview from './pages/influencer/Overview';
import InfluencerLinks from './pages/influencer/Links';
import InfluencerSales from './pages/influencer/Sales';
import InfluencerPayouts from './pages/influencer/Payouts';
import InfluencerProfile from './pages/influencer/Profile';
import InfluencerStatement from './pages/influencer/Statement';
import InfluencerPerformance from './pages/influencer/Performance';

import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      {/* Public store */}
      <Route element={<StoreLayout />}>
        <Route index element={<Home />} />
        <Route path="p/:slug" element={<ProductPage />} />
        <Route path="order/:token" element={<OrderSuccess />} />
        <Route path="downloads" element={<FindDownloads />} />
      </Route>

      {/* Private areas: no public login page. The sign-in form only appears at the
          direct /admin and /dashboard links, and nothing on the store links to them. */}

      {/* Admin dashboard */}
      <Route path="admin" element={<ProtectedRoute role="ADMIN"><AdminLayout /></ProtectedRoute>}>
        <Route index element={<AdminOverview />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="influencers" element={<AdminInfluencers />} />
        <Route path="influencers/:id" element={<AdminInfluencerDetail />} />
        <Route path="tracking" element={<AdminTracking />} />
        <Route path="coupons" element={<AdminCoupons />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="payouts" element={<AdminPayouts />} />
        <Route path="activity" element={<AdminActivity />} />
        <Route path="transactions" element={<AdminTransactions />} />
        <Route path="offers" element={<AdminOffers />} />
        <Route path="number-cards" element={<AdminStatCards />} />
        <Route path="ad-links" element={<AdminAdLinks />} />
        <Route path="account" element={<AdminAccount />} />
      </Route>

      {/* Influencer dashboard */}
      <Route path="dashboard" element={<ProtectedRoute role="INFLUENCER"><InfluencerLayout /></ProtectedRoute>}>
        <Route index element={<InfluencerOverview />} />
        <Route path="links" element={<InfluencerLinks />} />
        <Route path="sales" element={<InfluencerSales />} />
        <Route path="payouts" element={<InfluencerPayouts />} />
        <Route path="profile" element={<InfluencerProfile />} />
        <Route path="statement" element={<InfluencerStatement />} />
        <Route path="performance" element={<InfluencerPerformance />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
