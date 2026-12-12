import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthGuardProvider } from './contexts/AuthGuardContext';
import { useEffect, lazy, Suspense } from 'react';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import { useMatchStore } from './store/matchStore';
import { initSocket, setUserOnline, setUserOffline, onChallengeReceived, onChallengeAccepted } from './utils/socket';
import { Toaster, toast } from 'react-hot-toast';

// Core entry pages (eager)
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import Dashboard from './pages/Dashboard';

// Heavy / secondary routes (code-split for fast initial load)
const CodeEditor = lazy(() => import('./pages/CodeEditor'));
const CodeEditorNew = lazy(() => import('./pages/CodeEditorNew'));
const SoloPractice = lazy(() => import('./pages/SoloPractice'));
const Matchmaking = lazy(() => import('./pages/Matchmaking'));
const FriendChallenge = lazy(() => import('./pages/FriendChallenge'));
const JoinChallenge = lazy(() => import('./pages/JoinChallenge'));
const Results = lazy(() => import('./pages/Results'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Profile = lazy(() => import('./pages/Profile'));
const Admin = lazy(() => import('./pages/Admin'));
const AdminProblemMetadata = lazy(() => import('./pages/AdminProblemMetadata'));
const Problems = lazy(() => import('./pages/Problems'));
const DailyChallenge = lazy(() => import('./pages/DailyChallenge'));
const Submissions = lazy(() => import('./pages/Submissions'));
const Discussions = lazy(() => import('./pages/Discussions'));
const Challenges = lazy(() => import('./pages/Challenges'));
const Contests = lazy(() => import('./pages/Contests'));
const ContestDetail = lazy(() => import('./pages/ContestDetail'));
const ContestLive = lazy(() => import('./pages/ContestLive'));
const ContestRanking = lazy(() => import('./pages/ContestRanking'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Stories = lazy(() => import('./pages/Stories'));

const RouteFallback = () => (
  <div className="h-screen flex items-center justify-center bg-slate-50 dark:bg-[#1a1a2e]">
    <div className="w-6 h-6 border-2 border-slate-300 dark:border-[#3c3c3c] border-t-[#ffa116] rounded-full animate-spin" />
  </div>
);

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const token = useAuthStore((state) => state.token);
  return token ? children : <Navigate to="/login" />;
};

// Admin Route Component — requires both auth and admin role
const AdminRoute = ({ children }) => {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  if (!token) return <Navigate to="/login" />;
  if (user && !user.isAdmin) return <Navigate to="/" />;
  return children;
};

// App Routes Component (has access to useNavigate)
function AppRoutes() {
  const navigate = useNavigate();
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const getMe = useAuthStore((state) => state.getMe);
  const initTheme = useThemeStore((state) => state.initTheme);
  const acceptChallenge = useMatchStore((state) => state.acceptChallenge);
  const rejectChallenge = useMatchStore((state) => state.rejectChallenge);

  useEffect(() => {
    // Initialize theme
    initTheme();

    // Initialize socket
    initSocket();

    // Get user info if token exists
    if (token && !user) {
      getMe().catch(() => {
        localStorage.removeItem('token');
      });
    }
  }, [token, user, getMe, initTheme]);

  useEffect(() => {
    // Set user online/offline status
    if (user) {
      setUserOnline(user._id, user.email);

      const handleBeforeUnload = () => {
        setUserOffline(user._id);
      };

      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }
  }, [user]);

  useEffect(() => {
    // Listen for incoming challenge and show premium interactive notification toast
    if (user) {
      const handleChallengeReceived = (data) => {
        // Play notification sound
        try {
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-600.wav');
          audio.volume = 0.4;
          audio.play().catch(() => {});
        } catch (e) {}

        // Custom premium toast
        toast.custom((t) => (
          <div
            className={`${
              t.visible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
            } fixed top-0 left-0 right-0 z-[9999] bg-[#7fa64c] text-white shadow-lg flex items-center justify-between px-6 py-3.5 transition-all duration-300 ease-in-out border-b border-[#6c903f]`}
          >
            {/* Left Section: Icon & Message */}
            <div className="flex items-center space-x-3">
              <span className="text-xl animate-pulse">⚔️</span>
              <span className="text-sm font-semibold tracking-wide font-sans">
                <span className="font-bold underline text-yellow-200">@{data.challenger}</span> challenged you to a DSA Coding Battle!
              </span>
            </div>

            {/* Right Section: Actions & Close */}
            <div className="flex items-center space-x-4">
              <button
                onClick={async (e) => {
                  e.currentTarget.disabled = true;
                  e.currentTarget.textContent = 'Joining...';
                  toast.dismiss(t.id);
                  try {
                    await acceptChallenge(data.matchId);
                    navigate(`/match/${data.matchId}`);
                  } catch (err) {
                    toast.error('Failed to accept challenge');
                  }
                }}
                className="bg-white text-[#7fa64c] hover:bg-gray-100 font-bold px-4 py-1.5 rounded-md text-xs uppercase tracking-wider shadow-sm transition-all duration-150 disabled:opacity-60"
              >
                Accept
              </button>
              <button
                onClick={async () => {
                  toast.dismiss(t.id);
                  try {
                    await rejectChallenge(data.matchId);
                  } catch (err) {}
                }}
                className="bg-transparent border border-white hover:bg-white/10 text-white font-medium px-4 py-1.5 rounded-md text-xs uppercase tracking-wider transition-all duration-150"
              >
                Decline
              </button>
              <button
                onClick={() => toast.dismiss(t.id)}
                className="text-white/80 hover:text-white transition-colors pl-2 text-xl font-bold font-sans focus:outline-none"
                aria-label="Close"
              >
                &times;
              </button>
            </div>
          </div>
        ), { duration: 15000 });
      };

      onChallengeReceived(handleChallengeReceived);

      return () => {
        import('./utils/socket').then(({ removeListener }) => {
          removeListener('challenge-received', handleChallengeReceived);
        });
      };
    }
  }, [user, acceptChallenge, rejectChallenge, navigate]);

  useEffect(() => {
    // Listen for challenge acceptance - redirect both players to match
    if (user) {
      const handleChallengeAccepted = (data) => {
        navigate(`/match/${data.matchId}`);
      };
      
      onChallengeAccepted(handleChallengeAccepted);
      
      return () => {
        import('./utils/socket').then(({ removeListener }) => {
          removeListener('challenge-accepted', handleChallengeAccepted);
        });
      };
    }
  }, [user, navigate]);

  return (
    <>
      <Toaster position="top-right" reverseOrder={false} />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
        <Route path="/landing" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email/:token" element={<VerifyEmail />} />

        <Route path="/" element={token ? <ProtectedRoute><Dashboard /></ProtectedRoute> : <Landing />} />
        <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
        <Route path="/admin/problem-metadata" element={<AdminRoute><AdminProblemMetadata /></AdminRoute>} />
        <Route path="/problems" element={<Problems />} />
        <Route path="/daily-challenge" element={<DailyChallenge />} />
        <Route path="/submissions" element={<ProtectedRoute><Submissions /></ProtectedRoute>} />
        <Route path="/discussions" element={<Discussions />} />
        <Route path="/challenges" element={<Challenges />} />
        <Route path="/contests" element={<Contests />} />
        <Route path="/contests/:id" element={<ContestDetail />} />
        <Route path="/contests/:id/live" element={<ProtectedRoute><ContestLive /></ProtectedRoute>} />
        <Route path="/contests/:id/ranking" element={<ContestRanking />} />
        <Route path="/matchmaking" element={<Matchmaking />} />
        <Route path="/friend-challenge" element={<FriendChallenge />} />
        <Route path="/match/solo" element={<SoloPractice />} />
        <Route path="/match/join/:inviteCode" element={<ProtectedRoute><JoinChallenge /></ProtectedRoute>} />
        <Route path="/match/:matchId" element={<ProtectedRoute><CodeEditor /></ProtectedRoute>} />
        <Route path="/code-editor/:problemId" element={<CodeEditorNew />} />
        <Route path="/problem/:problemId" element={<CodeEditorNew />} />
        <Route path="/results/:matchId" element={<ProtectedRoute><Results /></ProtectedRoute>} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/stories" element={<Stories />} />

        <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </>
  );
}

function App() {
  return (
    <Router>
      <AuthGuardProvider>
        <AppRoutes />
      </AuthGuardProvider>
    </Router>
  );
}

export default App;

