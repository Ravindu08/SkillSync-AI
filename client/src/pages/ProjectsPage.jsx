import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FolderKanban, Sparkles, X } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ProjectsPage() {
  const { activeOrgId, activeRole } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    goals: '',
    priority: 'Medium',
    status: 'Active',
  });

  const canManage = ['Owner', 'Admin', 'ProjectManager'].includes(activeRole);

  const loadProjects = () => {
    setLoading(true);
    api
      .get('/projects')
      .then((res) => setProjects(res.data.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (activeOrgId) loadProjects();
  }, [activeOrgId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/projects', form);
    setProjects((prev) => [data.data, ...prev]);
    setShowCreate(false);
    setForm({ name: '', description: '', goals: '', priority: 'Medium', status: 'Active' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Projects</h1>
          <p className="text-sm text-slate-400">
            Manage delivery initiatives, milestones, and real-time Kanban boards.
          </p>
        </div>

        {canManage && (
          <div className="flex gap-3">
            <Link
              to="/ai-planner"
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 text-sm font-medium flex items-center gap-2 transition"
            >
              <Sparkles className="w-4 h-4" /> Plan with AI
            </Link>
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium flex items-center gap-2 transition"
            >
              <Plus className="w-4 h-4" /> New Project
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading projects...</p>
      ) : projects.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center">
          <FolderKanban className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-300 font-medium">No projects in this organization</p>
          <p className="text-sm text-slate-500 mt-1">
            Create a project or generate one using the AI Project Planner.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => {
            const pct = p.stats?.total
              ? Math.round((p.stats.done / p.stats.total) * 100)
              : 0;
            return (
              <Link
                key={p._id}
                to={`/projects/${p._id}`}
                className="bg-slate-900 border border-slate-800 hover:border-indigo-500/50 rounded-xl p-5 transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 font-medium">
                      {p.status}
                    </span>
                    <span className="text-xs text-slate-400">{p.priority} Priority</span>
                  </div>
                  <h3 className="text-base font-semibold text-white">{p.name}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">
                    {p.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800">
                  <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                    <span>Lead: {p.leadId?.name || 'Unassigned'}</span>
                    <span>
                      {p.stats?.done || 0}/{p.stats?.total || 0} Done ({pct}%)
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

      {/* Create Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">Create New Project</h2>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Project Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  placeholder="Customer Portal v2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                    <option>Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option>Planning</option>
                    <option>Active</option>
                    <option>On Hold</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
