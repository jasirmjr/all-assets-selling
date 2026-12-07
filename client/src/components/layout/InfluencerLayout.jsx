import { LayoutDashboard, Link2, ShoppingBag, Wallet, UserRound, ReceiptText, CalendarDays } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import DashboardShell from './DashboardShell';

const nav = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/links', label: 'My links', icon: Link2 },
  { section: 'History' },
  { to: '/dashboard/performance', label: 'Daily performance', icon: CalendarDays },
  { to: '/dashboard/sales', label: 'Sales', icon: ShoppingBag },
  { to: '/dashboard/statement', label: 'Earnings statement', icon: ReceiptText },
  { to: '/dashboard/payouts', label: 'Payouts', icon: Wallet },
  { section: 'Account' },
  { to: '/dashboard/profile', label: 'Profile', icon: UserRound },
];

export default function InfluencerLayout() {
  const { user } = useAuth();
  const status = user?.influencer?.status;

  const banner =
    status === 'PENDING' ? (
      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
        <b>Your account is awaiting approval.</b> Once the admin approves you, your links and coupon will start
        tracking sales. Meanwhile, add your payout details in Profile.
      </div>
    ) : null;

  return <DashboardShell nav={nav} badge="Partner" banner={banner} />;
}
