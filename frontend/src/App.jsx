import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { TooltipProvider } from './components/ui/tooltip.jsx';
import { TerminalShell } from './components/terminal/TerminalShell.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import HomePage from './pages/public/HomePage.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import DashboardPage from './pages/student/DashboardPage.jsx';
import ChaptersPage from './pages/student/ChaptersPage.jsx';
import LessonDetailPage from './pages/student/LessonDetailPage.jsx';
import QuizPage from './pages/student/QuizPage.jsx';
import AiTutorPage from './pages/student/AiTutorPage.jsx';
import AdminOverviewPage from './pages/admin/AdminOverviewPage.jsx';
import AdminChaptersPage from './pages/admin/AdminChaptersPage.jsx';
import AdminLessonsPage from './pages/admin/AdminLessonsPage.jsx';
import AdminQuestionsPage from './pages/admin/AdminQuestionsPage.jsx';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage.jsx';

export default function App() {
  const location = useLocation();

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={250}>
        <TerminalShell>
          <Routes location={location}>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRoles={['student', 'admin']}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chapters"
              element={
                <ProtectedRoute allowedRoles={['student', 'admin']}>
                  <ChaptersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/lessons/:id"
              element={
                <ProtectedRoute allowedRoles={['student', 'admin']}>
                  <LessonDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quiz/results/:resultId"
              element={
                <ProtectedRoute allowedRoles={['student', 'admin']}>
                  <QuizPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quiz/:chapterId"
              element={
                <ProtectedRoute allowedRoles={['student', 'admin']}>
                  <QuizPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-tutor"
              element={
                <ProtectedRoute allowedRoles={['student', 'admin']}>
                  <AiTutorPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/chapters"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminChaptersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/lessons"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminLessonsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/questions"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminQuestionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminAuditLogsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </TerminalShell>
      </TooltipProvider>
    </MotionConfig>
  );
}
