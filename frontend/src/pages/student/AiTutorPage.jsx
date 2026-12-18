import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bot,
  Code2,
  MessageSquare,
  PanelLeftOpen,
  Route as RouteIcon,
} from 'lucide-react';
import api, { AI_REQUEST_TIMEOUT } from '@/services/api.js';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import TutorSessionSidebar from '@/components/ai/TutorSessionSidebar.jsx';
import TutorChatView from '@/components/ai/TutorChatView.jsx';
import TutorExerciseWorkbench from '@/components/ai/TutorExerciseWorkbench.jsx';
import TutorStudyPlanView from '@/components/ai/TutorStudyPlanView.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Button } from '@/components/ui/button.jsx';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx';

const VALID_MODES = new Set(['qa', 'exercise', 'study_plan']);

export default function AiTutorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialHandledRef = useRef(false);
  const initialParamsRef = useRef({
    mode: searchParams.get('mode'),
    chapterId: searchParams.get('chapterId'),
    lessonId: searchParams.get('lessonId'),
  });

  const [chapters, setChapters] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [sessionDetail, setSessionDetail] = useState(null);
  const [messages, setMessages] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [studyPlanData, setStudyPlanData] = useState(null);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [generatingExercise, setGeneratingExercise] = useState(false);
  const [submittingSolution, setSubmittingSolution] = useState(false);
  const [revealingHint, setRevealingHint] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [error, setError] = useState('');

  const loadSessionDetail = useCallback(async (sessionId) => {
    if (!sessionId) return;
    setLoadingDetail(true);
    setError('');
    try {
      const res = await api.get(`/ai/tutor/sessions/${sessionId}`);
      setSessionDetail(res.data.session);
      setMessages(res.data.messages || []);
      setExercises(res.data.exercises || []);
      setStudyPlanData(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải dữ liệu phiên Gia sư AI.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const syncSessionsAndMessagesSilently = useCallback(async (sessionId) => {
    if (!sessionId) return;
    const [listRes, detailRes] = await Promise.all([
      api.get('/ai/tutor/sessions').catch(() => null),
      api.get(`/ai/tutor/sessions/${sessionId}`).catch(() => null),
    ]);
    if (listRes?.data?.sessions) {
      setSessions(listRes.data.sessions);
    }
    if (detailRes?.data) {
      if (detailRes.data.session) setSessionDetail(detailRes.data.session);
      if (Array.isArray(detailRes.data.messages)) setMessages(detailRes.data.messages);
      if (Array.isArray(detailRes.data.exercises)) setExercises(detailRes.data.exercises);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoadingInit(true);
      setError('');
      try {
        const [chapRes, sessRes] = await Promise.all([
          api.get('/chapters').catch(() => ({ data: { chapters: [] } })),
          api.get('/ai/tutor/sessions'),
        ]);
        if (cancelled) return;

        const loadedChapters = chapRes.data?.chapters || [];
        let loadedSessions = sessRes.data?.sessions || [];
        setChapters(loadedChapters);

        const { mode: paramMode, chapterId: paramChapterId, lessonId: paramLessonId } =
          initialParamsRef.current;
        const hasContextParams =
          !initialHandledRef.current && (paramMode || paramChapterId || paramLessonId);

        if (hasContextParams) {
          initialHandledRef.current = true;
          const mode = VALID_MODES.has(paramMode) ? paramMode : 'qa';
          const createdRes = await api.post('/ai/tutor/sessions', {
            mode,
            chapter_id: paramChapterId ? Number(paramChapterId) : null,
            lesson_id: paramLessonId ? Number(paramLessonId) : null,
          });
          if (cancelled) return;
          const created = createdRes.data.session;
          loadedSessions = [created, ...loadedSessions];
          setSearchParams({}, { replace: true });
        } else if (loadedSessions.length === 0) {
          const createdRes = await api.post('/ai/tutor/sessions', { mode: 'qa' });
          if (cancelled) return;
          loadedSessions = [createdRes.data.session];
        }

        setSessions(loadedSessions);
        const firstId = loadedSessions[0]?.id || null;
        setActiveSessionId(firstId);
        if (firstId) {
          await loadSessionDetail(firstId);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Không thể khởi tạo trang Gia sư AI.');
        }
      } finally {
        if (!cancelled) setLoadingInit(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [loadSessionDetail, setSearchParams]);

  const handleSelectSession = async (sessionId) => {
    setMobileDrawerOpen(false);
    if (sessionId === activeSessionId) return;
    setActiveSessionId(sessionId);
    await loadSessionDetail(sessionId);
  };

  const handleCreateSession = async ({ mode, chapter_id, lesson_id, title }) => {
    setCreatingSession(true);
    setError('');
    try {
      const res = await api.post('/ai/tutor/sessions', {
        mode,
        chapter_id: chapter_id || null,
        lesson_id: lesson_id || null,
        title,
      });
      const created = res.data.session;
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
      setSessionDetail(created);
      setMessages([]);
      setExercises([]);
      setStudyPlanData(null);
      setMobileDrawerOpen(false);
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo phiên Gia sư AI mới.');
      return false;
    } finally {
      setCreatingSession(false);
    }
  };

  const handleRenameSession = async (sessionId, title) => {
    try {
      const res = await api.patch(`/ai/tutor/sessions/${sessionId}`, { title });
      const updated = res.data.session;
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, ...updated } : s)));
      if (sessionDetail?.id === sessionId) {
        setSessionDetail(updated);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể đổi tên phiên.');
    }
  };

  const handleDeleteSession = async (sessionId) => {
    setError('');
    try {
      await api.delete(`/ai/tutor/sessions/${sessionId}`);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);

      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          setActiveSessionId(remaining[0].id);
          await loadSessionDetail(remaining[0].id);
        } else {
          const createdRes = await api.post('/ai/tutor/sessions', { mode: 'qa' });
          const fallbackSession = createdRes.data.session;
          setSessions([fallbackSession]);
          setActiveSessionId(fallbackSession.id);
          setSessionDetail(fallbackSession);
          setMessages([]);
          setExercises([]);
          setStudyPlanData(null);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xóa phiên.');
    }
  };

  const handleModeChange = async (nextMode) => {
    if (!activeSessionId || !VALID_MODES.has(nextMode)) return;
    setSessionDetail((prev) => (prev ? { ...prev, mode: nextMode } : prev));
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSessionId ? { ...s, mode: nextMode } : s))
    );
    try {
      await api.patch(`/ai/tutor/sessions/${activeSessionId}`, { mode: nextMode });
    } catch {
      // Non-blocking mode sync
    }
  };

  const handleUpdateContext = async ({ chapter_id, lesson_id }) => {
    if (!activeSessionId) return;
    try {
      const res = await api.patch(`/ai/tutor/sessions/${activeSessionId}`, {
        chapter_id,
        lesson_id,
      });
      const updated = res.data.session;
      setSessionDetail(updated);
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSessionId ? { ...s, ...updated } : s))
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể cập nhật ngữ cảnh phiên.');
    }
  };

  const handleSendMessage = async (promptText) => {
    if (!activeSessionId) return false;
    setSendingMessage(true);
    setError('');
    try {
      const res = await api.post(
        `/ai/tutor/sessions/${activeSessionId}/messages`,
        {
          prompt: promptText,
        },
        { timeout: AI_REQUEST_TIMEOUT }
      );
      const newMessages = res.data.messages || [];
      setMessages((prev) => [...prev, ...newMessages]);

      const refreshedList = await api.get('/ai/tutor/sessions').catch(() => null);
      if (refreshedList?.data?.sessions) {
        setSessions(refreshedList.data.sessions);
        const current = refreshedList.data.sessions.find((s) => s.id === activeSessionId);
        if (current) setSessionDetail(current);
      }
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Gia sư AI hiện không phản hồi được.');
      return false;
    } finally {
      setSendingMessage(false);
    }
  };

  const handleRateMessage = async (messageId, isHelpful) => {
    try {
      const res = await api.patch(`/ai/tutor/messages/${messageId}/feedback`, {
        is_helpful: isHelpful,
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, is_helpful: res.data.is_helpful } : m))
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu đánh giá phản hồi.');
    }
  };

  const handleGenerateExercise = async (payload) => {
    if (!activeSessionId) return null;
    setGeneratingExercise(true);
    setError('');
    try {
      const res = await api.post(`/ai/tutor/sessions/${activeSessionId}/exercises`, payload, {
        timeout: AI_REQUEST_TIMEOUT,
      });
      const created = res.data.exercise;
      setExercises((prev) => [created, ...prev]);
      await syncSessionsAndMessagesSilently(activeSessionId);
      return created;
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo bài tập lúc này.');
      return null;
    } finally {
      setGeneratingExercise(false);
    }
  };

  const handleRevealHint = async (exerciseId) => {
    setRevealingHint(true);
    setError('');
    try {
      const res = await api.post(`/ai/tutor/exercises/${exerciseId}/hint`);
      const updated = res.data.exercise;
      setExercises((prev) => prev.map((ex) => (ex.id === exerciseId ? updated : ex)));
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể mở gợi ý.');
    } finally {
      setRevealingHint(false);
    }
  };

  const handleSubmitSolution = async (exerciseId, submission) => {
    setSubmittingSolution(true);
    setError('');
    try {
      const res = await api.post(
        `/ai/tutor/exercises/${exerciseId}/submit`,
        { submission },
        { timeout: AI_REQUEST_TIMEOUT }
      );
      const updated = res.data.exercise;
      setExercises((prev) => prev.map((ex) => (ex.id === exerciseId ? updated : ex)));
      await syncSessionsAndMessagesSilently(activeSessionId);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể chấm bài lúc này.');
    } finally {
      setSubmittingSolution(false);
    }
  };

  const handleGenerateStudyPlan = async () => {
    if (!activeSessionId) return;
    setGeneratingPlan(true);
    setError('');
    try {
      const res = await api.post(
        `/ai/tutor/sessions/${activeSessionId}/study-plan`,
        {},
        { timeout: AI_REQUEST_TIMEOUT }
      );
      setStudyPlanData({
        progressSummary: res.data.progressSummary,
        chapterBreakdown: res.data.chapterBreakdown,
        plan_md: res.data.plan_md,
      });
      if (res.data.message) {
        setMessages((prev) => [...prev, res.data.message]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể phân tích lộ trình học tập.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handlePracticeWeakChapter = async (chapterId) => {
    await handleUpdateContext({ chapter_id: chapterId, lesson_id: null });
    await handleModeChange('exercise');
  };

  const activeMode = sessionDetail?.mode || 'qa';

  if (loadingInit) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
        <TerminalPane moduleCode="PHIÊN" title="Đang tải danh sách phiên…" icon={Bot} accent="teal">
          <div className="flex flex-col gap-2.5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </TerminalPane>
        <TerminalPane moduleCode="GIA SƯ AI" title="Đang khởi tạo không gian học…" icon={Bot} accent="teal">
          <Skeleton className="h-80 w-full" />
        </TerminalPane>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Gia sư AI C++
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Hỏi đáp nhiều lượt, giao &amp; chấm bài tập code và đề xuất lộ trình ôn tập cá nhân
          </p>
        </div>

        <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
          <SheetTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="lg:hidden">
              <PanelLeftOpen data-icon="inline-start" aria-hidden="true" />
              Phiên học ({sessions.length})
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[88vw] max-w-sm">
            <SheetHeader>
              <SheetTitle>Danh sách phiên Gia sư AI</SheetTitle>
              <SheetDescription>
                Chọn phiên cũ để tiếp tục hoặc tạo phiên mới theo chủ đề.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4 h-[calc(100vh-140px)]">
              <TutorSessionSidebar
                sessions={sessions}
                activeSessionId={activeSessionId}
                chapters={chapters}
                creating={creatingSession}
                hideTitle
                onSelectSession={handleSelectSession}
                onCreateSession={handleCreateSession}
                onRenameSession={handleRenameSession}
                onDeleteSession={handleDeleteSession}
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* Desktop Session Sidebar */}
        <TerminalPane
          moduleCode="LỊCH SỬ"
          title="Quản lý phiên"
          icon={Bot}
          accent="teal"
          className="hidden lg:block"
        >
          <TutorSessionSidebar
            sessions={sessions}
            activeSessionId={activeSessionId}
            chapters={chapters}
            creating={creatingSession}
            hideTitle
            onSelectSession={handleSelectSession}
            onCreateSession={handleCreateSession}
            onRenameSession={handleRenameSession}
            onDeleteSession={handleDeleteSession}
          />
        </TerminalPane>

        {/* Active Tutor Workbench */}
        <TerminalPane
          moduleCode="WORKBENCH"
          title={sessionDetail?.title || 'Phiên làm việc'}
          icon={Bot}
          accent="teal"
        >
          {loadingDetail ? (
            <div className="flex flex-col gap-3 py-4">
              <Skeleton className="h-10 w-72" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : (
            <Tabs value={activeMode} onValueChange={handleModeChange} className="w-full">
              <TabsList className="mb-4 grid w-full grid-cols-3">
                <TabsTrigger value="qa" className="gap-1 px-1.5 text-[11px] sm:gap-1.5 sm:px-3 sm:text-sm">
                  <MessageSquare className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Hỏi đáp &amp; Debug</span>
                </TabsTrigger>
                <TabsTrigger value="exercise" className="gap-1 px-1.5 text-[11px] sm:gap-1.5 sm:px-3 sm:text-sm">
                  <Code2 className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Bài tập C++</span>
                </TabsTrigger>
                <TabsTrigger value="study_plan" className="gap-1 px-1.5 text-[11px] sm:gap-1.5 sm:px-3 sm:text-sm">
                  <RouteIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Lộ trình ôn tập</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="qa">
                <TutorChatView
                  session={sessionDetail}
                  messages={messages}
                  chapters={chapters}
                  sending={sendingMessage}
                  onSendMessage={handleSendMessage}
                  onUpdateContext={handleUpdateContext}
                  onRateMessage={handleRateMessage}
                />
              </TabsContent>

              <TabsContent value="exercise">
                <TutorExerciseWorkbench
                  session={sessionDetail}
                  exercises={exercises}
                  chapters={chapters}
                  generating={generatingExercise}
                  submitting={submittingSolution}
                  revealingHint={revealingHint}
                  onGenerateExercise={handleGenerateExercise}
                  onRevealHint={handleRevealHint}
                  onSubmitSolution={handleSubmitSolution}
                />
              </TabsContent>

              <TabsContent value="study_plan">
                <TutorStudyPlanView
                  messages={messages}
                  studyPlanData={studyPlanData}
                  generating={generatingPlan}
                  onGeneratePlan={handleGenerateStudyPlan}
                  onPracticeWeakChapter={handlePracticeWeakChapter}
                />
              </TabsContent>
            </Tabs>
          )}
        </TerminalPane>
      </div>
    </div>
  );
}
