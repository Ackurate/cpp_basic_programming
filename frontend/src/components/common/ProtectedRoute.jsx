import { Navigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthContext.jsx';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <TerminalPane moduleCode="PHIÊN" title="Đang kiểm tra tài khoản" icon={Shield}>
        <div className="flex flex-col gap-3">
          <div className="font-mono text-xs text-muted-foreground">
            Đang xác thực phiên đăng nhập…
          </div>
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-24 w-full" />
        </div>
      </TerminalPane>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback = user.role === 'admin' ? '/admin' : '/dashboard';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
