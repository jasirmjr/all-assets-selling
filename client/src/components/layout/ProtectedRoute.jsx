import { Navigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../ui/Card';
import Login from '../../pages/auth/Login';
import NotFound from '../../pages/NotFound';

const HOME = { ADMIN: '/admin', INFLUENCER: '/dashboard' };

/**
 * Guards the private areas. Signed-out visitors get the sign-in form in place
 * (only reachable by knowing the direct link). Signed-in users on the other
 * role's link are sent to their own area, which reveals nothing they can't already see.
 */
export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) return <Spinner className="min-h-screen items-center" />;
  if (!user) return <Login />;
  if (role && user.role !== role) return HOME[user.role] ? <Navigate to={HOME[user.role]} replace /> : <NotFound />;
  return children;
}
