import { LayoutDashboard, Package, Users, BarChart3, ShoppingBag, Wallet, History, ArrowLeftRight, Ticket, UserCog, Megaphone, Hash, Link2 } from 'lucide-react';
import DashboardShell from './DashboardShell';

const nav = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { section: 'Money' },
  { to: '/admin/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/payouts', label: 'Payouts', icon: Wallet },
  { section: 'Store' },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/influencers', label: 'Influencers', icon: Users },
  { to: '/admin/coupons', label: 'Coupons', icon: Ticket },
  { to: '/admin/offers', label: 'Offer banner', icon: Megaphone },
  { to: '/admin/ad-links', label: 'Ad links', icon: Link2 },
  { to: '/admin/number-cards', label: 'Number cards', icon: Hash },
  { to: '/admin/tracking', label: 'Tracking', icon: BarChart3 },
  { to: '/admin/activity', label: 'Activity log', icon: History },
  { to: '/admin/account', label: 'Account', icon: UserCog },
];

export default function AdminLayout() {
  return <DashboardShell nav={nav} badge="Admin" />;
}
