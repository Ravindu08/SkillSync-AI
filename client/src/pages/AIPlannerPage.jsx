import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle2, Trash2, Plus, AlertCircle } from 'lucide-react';
import api from '../api/client';

export default function AIPlannerPage() {
  const navigate = useNavigate();
  const [brief, setBrief] = useState({
    title: '',
    description: '',
    targetWeeks: 8,
    teamSize: 4,
    constraints: '',
  });
  const [generating, setGenerating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [draft, setDraft] = useState(null);
  const [usedFallback, setUsedFallback] = useState(false);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const { data } = await api.post('/ai/plan', brief);
      setDraft(data.data.plan);
      setUsedFallback(data.data.usedFallback);
    } finally {
      setGenerating(false);
    }
  };

  const handleApproveAndCreate = async () => {
    if (!draft) return;
    setCommitting(true);
    try {
      const startDate = new Date();
      const targetEndDate = new Date(
        startDate.getTime() + brief.targetWeeks * 7 * 24 * 60 * 60 * 1000
      );

      const { data: projRes } = await api.post('/projects', {
        name: brief.title,
        description: draft.executiveSummary || brief.description,
        goals: brief.description,
        status: 'Active',
        priority: 'High',
        startDate: startDate.toISOString(),
        targetEndDate: targetEndDate.toISOString(),
      });

      const projectId = projRes.data._id;

      for (const [idx, ms] of (draft.milestones || []).entries()) {
        const dueDate = new Date(
          startDate.getTime() + (ms.targetWeek || idx + 1) * 7 * 24 * 60 * 60 * 1000
        );
        await api.post(`/projects/${projectId}/milestones`, {
          title: ms.title,
          description: ms.description,
          dueDate: dueDate.toISOString(),
          order: idx + 1,
        });
      }

      navigate(`/projects/${projectId}`);
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-indigo-400" /> AI Project Planner
        </h1>
        <p className="text-sm text-slate-400">
          Generate a structured project blueprint with milestones. Nothing is saved until you review and approve.
        </p>
      </div>

      <form
        onSubmit={handleGenerate}
        className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">Project Title</label>
            <input
              required
              value={brief.title}
              onChange={(e) => setBrief({ ...brief, title: e.target.value })}
              placeholder="e.g., B2B SaaS Billing & Analytics Portal"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Weeks</label>
              <input
                type="number"
                min={1}
                max={104}
                value={brief.targetWeeks}
                onChange={(e) => setBrief({ ...brief, targetWeeks: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Team Size</label>
              <input
                type="number"
                min={1}
                max={50}
                value={brief.teamSize}
                onChange={(e) => setBrief({ ...brief, teamSize: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Project Goals & Scope Description
          </label>
          <textarea
            required
            rows={4}
            value={brief.description}
            onChange={(e) => setBrief({ ...brief, description: e.target.value })}
            placeholder="Describe the core product features, target users, integrations, and expected outcomes..."
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Constraints (Optional)
          </label>
          <input
            value={brief.constraints}
            onChange={(e) => setBrief({ ...brief, constraints: e.target.value })}
            placeholder="e.g., Must support SOC2 audit logging, mobile-responsive UI"
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
          />
        </div>

        <button
          type="submit"
          disabled={generating}
          className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          {generating ? 'Generating Draft Plan...' : 'Generate AI Draft Plan'}
        </button>
      </form>

      {draft && (
        <div className="bg-slate-900 border border-indigo-500/40 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-semibold">
                Draft Proposal — Review Before Saving
              </span>
              <h2 className="text-lg font-bold text-white mt-1">Editable Project Blueprint</h2>
            </div>

            <button
              onClick={handleApproveAndCreate}
              disabled={committing}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {committing ? 'Creating Project...' : 'Approve & Create Project'}
            </button>
          </div>

          {usedFallback && (
            <div className="p-3 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              Generated using structured fallback template (configure GEMINI_API_KEY for live Gemini generation).
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Executive Summary</label>
            <textarea
              rows={2}
              value={draft.executiveSummary}
              onChange={(e) => setDraft({ ...draft, executiveSummary: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Proposed Milestones</h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    milestones: [
                      ...(draft.milestones || []),
                      { title: 'New Milestone', description: '', targetWeek: brief.targetWeeks },
                    ],
                  })
                }
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Milestone
              </button>
            </div>

            {(draft.milestones || []).map((ms, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 space-y-2"
              >
                <div className="flex items-center gap-3">
                  <input
                    value={ms.title}
                    onChange={(e) => {
                      const next = [...draft.milestones];
                      next[idx] = { ...ms, title: e.target.value };
                      setDraft({ ...draft, milestones: next });
                    }}
                    className="flex-1 bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-sm text-white font-medium"
                  />
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    Week
                    <input
                      type="number"
                      min={1}
                      value={ms.targetWeek}
                      onChange={(e) => {
                        const next = [...draft.milestones];
                        next[idx] = { ...ms, targetWeek: Number(e.target.value) };
                        setDraft({ ...draft, milestones: next });
                      }}
                      className="w-16 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                    />
                  </div>
                  <button
                    onClick={() =>
                      setDraft({
                        ...draft,
                        milestones: draft.milestones.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  value={ms.description}
                  onChange={(e) => {
                    const next = [...draft.milestones];
                    next[idx] = { ...ms, description: e.target.value };
                    setDraft({ ...draft, milestones: next });
                  }}
                  placeholder="Milestone deliverables..."
                  className="w-full bg-slate-800/60 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-300"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
