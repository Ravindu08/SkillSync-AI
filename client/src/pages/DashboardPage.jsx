import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, AlertTriangle, CheckCircle2, Clock, Sparkles, ArrowRight } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { activeOrgId, user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeOrgId) return;
    setLoading(true);
    Promise.all([api.get('/analytics/overview'), api.get('/projects')])
      .then(([ovRes, projRes]) => {
        setOverview(ovRes.data.data);
        setProjects(projRes.data.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeOrgId]);

  if (loading) {
    return <div className="text-slate-400 text-sm">Loading workspace overview...</div>;
  }

  const totalTasks =
    overview?.tasksByStatus?.reduce((sum, r) => sum + r.count, 0) || 0;
  const doneTasks =
    overview?.tasksByStatus?.find((r) => r.status === 'Done')?.count || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Welcome back, {user?.name}</h1>
          <p className="text-sm text-slate-400">
            Real-time delivery health, team utilization, and project progress.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/ai-planner"
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium flex items-center gap-2 transition"
          >
            <Sparkles className="w-4 h-4" /> AI Project Planner
          </Link>
          <Link
            to="/projects"
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition"
          >
            View All Projects
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Active Projects</span>
            <FolderKanban className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-bold text-white">{overview?.projectsCount || 0}</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Total Tasks</span>
            <Clock className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-white">{totalTasks}</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Completed Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white">
            {doneTasks}{' '}
            <span className="text-xs font-normal text-slate-400">
              ({totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0}%)
            </span>
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Overdue Tasks</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white">{overview?.overdueCount || 0}</p>
        </div>
      </div>

      {/* Recent Projects */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white">Recent Projects</h2>
          <Link to="/projects" className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
            All projects <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {projects.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-sm">
            No projects yet. Create one manually or use the{' '}
            <Link to="/ai-planner" className="text-indigo-400 underline">
              AI Project Planner
            </Link>
            .
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.slice(0, 6).map((p) => {
              const pct = p.stats?.total
                ? Math.round((p.stats.done / p.stats.total) * 100)
                : 0;
              return (
                <Link
                  key={p._id}
                  to={`/projects/${p._id}`}
                  className="block bg-slate-950/60 border border-slate-800 hover:border-indigo-500/50 rounded-xl p-4 transition"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300">
                      {p.status}
                    </span>
                    <span className="text-xs text-slate-400">{p.priority}</span>
                  </div>
                  <h3 className="font-semibold text-white truncate">{p.name}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2 mt-1 min-h-[32px]">
                    {p.description || 'No description'}
                  </p>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                      <span>Progress</span>
                      <span>
                        {p.stats?.done || 0}/{p.stats?.total || 0} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
