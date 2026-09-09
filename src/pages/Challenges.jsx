import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { 
  ChevronLeft, 
  Search, 
  Code2, 
  CheckCircle2, 
  ChevronRight, 
  Filter, 
  X 
} from 'lucide-react';
import GuestHeader from '../components/GuestHeader';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function Challenges() {
  const navigate = useNavigate();
  const { user, token } = useAuthStore();

  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [selectedTag, setSelectedTag] = useState('All');

  useEffect(() => {
    fetchCpProblems();
  }, [token]);

  const fetchCpProblems = async () => {
    try {
      setLoading(true);
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await axios.get(`${API_URL}/problems?isCP=true&limit=1000`, { headers });
      const list = res.data?.problems || [];
      setProblems(list);
    } catch (error) {
      console.error('Fetch CP problems error:', error);
      toast.error('Failed to load CP challenges');
    } finally {
      setLoading(false);
    }
  };

  // Distinct tags for quick filtering
  const allTags = useMemo(() => {
    const set = new Set();
    problems.forEach(p => {
      (p.tags || []).forEach(t => set.add(t));
    });
    return ['All', ...Array.from(set).sort()];
  }, [problems]);

  // Filtered problems list
  const filteredProblems = useMemo(() => {
    return problems.filter(p => {
      // Difficulty filter
      if (selectedDifficulty !== 'All' && p.difficulty !== selectedDifficulty) {
        return false;
      }
      // Tag filter
      if (selectedTag !== 'All' && !(p.tags || []).includes(selectedTag)) {
        return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = (p.title || '').toLowerCase().includes(q);
        const tagMatch = (p.tags || []).some(t => t.toLowerCase().includes(q));
        const descMatch = (p.description || '').toLowerCase().includes(q);
        if (!titleMatch && !tagMatch && !descMatch) return false;
      }
      return true;
    });
  }, [problems, selectedDifficulty, selectedTag, searchQuery]);

  // Counts by difficulty
  const counts = useMemo(() => {
    return {
      all: problems.length,
      easy: problems.filter(p => p.difficulty === 'Easy').length,
      medium: problems.filter(p => p.difficulty === 'Medium').length,
      hard: problems.filter(p => p.difficulty === 'Hard').length
    };
  }, [problems]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-dark-950 text-gray-900 dark:text-gray-100 flex flex-col">
      {/* Standard App Header matching screenshot */}
      <header className="bg-white dark:bg-dark-900 border-b border-gray-200 dark:border-dark-800 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-dark-800 rounded-lg transition"
              title="Back"
            >
              <ChevronLeft className="w-5 h-5 text-gray-700 dark:text-gray-300" />
            </button>
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-gray-900 dark:bg-white rounded-lg">
                <Code2 className="w-5 h-5 text-white dark:text-gray-900" />
              </div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Challenges</h1>
            </div>
          </div>
          <GuestHeader />
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {/* Filter Controls Toolbar */}
        <div className="mb-6 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 dark:text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search CP problems by title or topic..."
                className="w-full pl-10 pr-9 py-2 bg-white dark:bg-dark-900 border border-gray-200 dark:border-dark-800 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-yellow-500"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Difficulty Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {[
                { id: 'All', label: 'All', count: counts.all, color: 'text-gray-600 dark:text-gray-400' },
                { id: 'Easy', label: 'Easy', count: counts.easy, color: 'text-green-600 dark:text-green-400' },
                { id: 'Medium', label: 'Medium', count: counts.medium, color: 'text-yellow-600 dark:text-yellow-400' },
                { id: 'Hard', label: 'Hard', count: counts.hard, color: 'text-red-600 dark:text-red-400' }
              ].map(diff => (
                <button
                  key={diff.id}
                  onClick={() => setSelectedDifficulty(diff.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 border whitespace-nowrap ${
                    selectedDifficulty === diff.id
                      ? 'bg-yellow-500 hover:bg-yellow-400 border-yellow-500 text-gray-950 font-bold shadow-sm'
                      : 'bg-white dark:bg-dark-900 border-gray-200 dark:border-dark-800 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:border-gray-300 dark:hover:border-dark-700'
                  }`}
                >
                  <span>{diff.label}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                    selectedDifficulty === diff.id
                      ? 'bg-yellow-600/30 text-gray-950 font-bold'
                      : 'bg-gray-100 dark:bg-dark-800 ' + diff.color
                  }`}>
                    {diff.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Topic Tags Scrollbar */}
          {allTags.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-dark-800">
              <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 pl-1 pr-2 whitespace-nowrap">
                <Filter className="w-3 h-3 text-yellow-500" /> Topic:
              </span>
              {allTags.map(tag => (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(tag)}
                  className={`px-2.5 py-1 rounded-md text-xs transition whitespace-nowrap ${
                    selectedTag === tag
                      ? 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border border-yellow-500/30 font-semibold'
                      : 'bg-white dark:bg-dark-900 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-dark-800 hover:bg-gray-50 dark:hover:bg-dark-800'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Problems List */}
        {loading ? (
          <div className="space-y-3 py-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-16 bg-white dark:bg-dark-900 border border-gray-200 dark:border-dark-800 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredProblems.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-dark-900 border border-gray-200 dark:border-dark-800 rounded-xl p-8">
            <Code2 className="w-12 h-12 text-gray-400 dark:text-gray-600 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">No CP Problems Match Your Filters</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-sm mx-auto">
              Try adjusting your search keywords or switching difficulty filters.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedDifficulty('All');
                setSelectedTag('All');
              }}
              className="mt-4 px-4 py-2 bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-gray-950 font-bold text-xs rounded-lg transition shadow-sm"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredProblems.map((problem, index) => {
              const diffBadge = 
                problem.difficulty === 'Easy' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800/40' :
                problem.difficulty === 'Medium' ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800/40' :
                'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/40';

              return (
                <div
                  key={problem._id}
                  onClick={() => navigate(`/problem/${problem._id}`)}
                  className="group bg-white dark:bg-dark-900 hover:border-yellow-500/60 dark:hover:border-yellow-500/60 border border-gray-200 dark:border-dark-800 rounded-lg p-3.5 sm:p-4 transition-all duration-200 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 shadow-sm hover:shadow-md"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    {/* Index Number */}
                    <div className="w-7 h-7 rounded-md bg-gray-100 dark:bg-dark-800 border border-gray-200 dark:border-dark-700 text-gray-600 dark:text-gray-400 text-xs font-bold flex items-center justify-center shrink-0 group-hover:text-yellow-600 dark:group-hover:text-yellow-400 group-hover:border-yellow-500/40 transition">
                      {index + 1}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white group-hover:text-yellow-600 dark:group-hover:text-yellow-400 transition truncate">
                          {problem.title}
                        </h3>

                        {/* Difficulty Badge */}
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${diffBadge}`}>
                          {problem.difficulty}
                        </span>

                        {/* Solved Status */}
                        {problem.solved && (
                          <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-800/40 text-green-700 dark:text-green-400 rounded text-[11px] font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Solved
                          </span>
                        )}
                      </div>

                      {/* Problem Description Preview */}
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1 mb-1.5">
                        {problem.description?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
                      </p>

                      {/* Algorithmic Tags */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(problem.tags || []).map(tag => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 bg-gray-100 dark:bg-dark-800 text-gray-600 dark:text-gray-400 text-[10px] rounded font-medium border border-gray-200 dark:border-dark-700"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/problem/${problem._id}`);
                      }}
                      className="px-3.5 py-1.5 bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-gray-950 font-bold rounded-lg text-xs transition flex items-center gap-1.5 shadow-sm group-hover:translate-x-0.5"
                    >
                      <Code2 className="w-3.5 h-3.5 text-gray-950" />
                      Solve Challenge
                      <ChevronRight className="w-3.5 h-3.5 text-gray-950/70" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer info bar */}
        {!loading && filteredProblems.length > 0 && (
          <div className="mt-6 text-center text-xs text-gray-500 dark:text-gray-400">
            Showing {filteredProblems.length} of {problems.length} Competitive Programming Challenges
          </div>
        )}
      </main>
    </div>
  );
}
