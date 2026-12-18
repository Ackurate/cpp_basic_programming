import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext.jsx';
import { AuthWorkbenchPanel } from '@/components/terminal/AuthWorkbenchPanel.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field.jsx';
import { Input } from '@/components/ui/input.jsx';

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Mật khẩu phải có ít nhất 8 ký tự.');
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError('Mật khẩu quá dài (tối đa 72 byte).');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      await register(fullName, email, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng ký thất bại. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthWorkbenchPanel
      paneTitle="Tạo tài khoản mới"
      heading="Đăng ký tài khoản"
      subtitle="Bắt đầu học 7 chương C++ căn bản kèm mô phỏng và Trợ lý AI"
    >
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="reg-name">Họ và tên</FieldLabel>
            <Input
              id="reg-name"
              name="full_name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Nguyễn Văn A…"
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="reg-email">Email</FieldLabel>
            <Input
              id="reg-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="sinhvien@example.com…"
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="reg-password">Mật khẩu (tối thiểu 8 ký tự)</FieldLabel>
            <Input
              id="reg-password"
              name="new_password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Tối thiểu 8 ký tự…"
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="reg-confirm">Xác nhận mật khẩu</FieldLabel>
            <Input
              id="reg-confirm"
              name="confirm_password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Nhập lại mật khẩu…"
              required
            />
          </Field>
        </FieldGroup>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
              Đang tạo tài khoản…
            </>
          ) : (
            <>
              <UserPlus data-icon="inline-start" aria-hidden="true" />
              Đăng ký
            </>
          )}
        </Button>
      </form>
    </AuthWorkbenchPanel>
  );
}
