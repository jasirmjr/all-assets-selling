import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../ui/Card';
import Login from '../../pages/auth/Login';
import NotFound from '../../pages/NotFound';

/**
 * Guards the private areas. Signed-out visitors get the sign-in form in place
 * (only reachable by knowing the direct link); signed-in users of another role
 * see a plain 404 so the area's existence isn't revealed.
 */
export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) return <Spinner className="min-h-screen items-center" />;
  if (!user) return <Login />;
  if (role && user.role !== role) return <NotFound />;
  return children;
}
