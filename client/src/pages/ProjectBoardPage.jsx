import { useEffect, useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus,
  Sparkles,
  ShieldAlert,
  Users,
  MessageSquare,
  X,
  UserCheck,
  Clock,
  Trash2,
  Send,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const COLUMNS = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'];

const PRIORITY_BADGE = {
  Low: 'bg-slate-700 text-slate-300',
  Medium: 'bg-sky-500/15 text-sky-300',
  High: 'bg-amber-500/15 text-amber-300',
  Critical: 'bg-rose-500/20 text-rose-300',
};

function TaskCard({ task, onClick }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task._id, data: { task } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onClick(task)}
      className="bg-slate-900 border border-slate-800 hover:border-indigo-500/50 rounded-xl p-3.5 cursor-pointer space-y-2.5 shadow-sm transition"
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${PRIORITY_BADGE[task.priority]}`}>
          {task.priority}
        </span>
        <span className="text-[11px] text-slate-400 flex items-center gap-1">
          <Clock className="w-3 h-3" /> {task.estimatedHours || 4}h
        </span>
      </div>

      <h4 className="text-sm font-medium text-white leading-snug">{task.title}</h4>

      {task.requiredSkills?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.requiredSkills.slice(0, 3).map((s) => (
            <span
              key={s.name}
              className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300"
            >
              {s.name}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-xs text-slate-400">
        <span className="truncate">
          {task.assigneeId?.name ? task.assigneeId.name : 'Unassigned'}
        </span>
        {task.milestoneId?.title && (
          <span className="text-[10px] text-indigo-300 truncate max-w-[100px]">
            {task.milestoneId.title}
          </span>
        )}
      </div>
    </div>
  );
}

function KanbanColumn({ status, tasks, onTaskClick }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className={`w-72 shrink-0 rounded-xl p-3 flex flex-col max-h-[calc(100vh-230px)] border transition ${
        isOver
          ? 'bg-indigo-950/20 border-indigo-500/50'
          : 'bg-slate-900/50 border-slate-800/80'
      }`}
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          {status}
        </h3>
        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
          {tasks.length}
        </span>
      </div>

      <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2.5 overflow-y-auto flex-1 pr-1">
          {tasks.map((task) => (
            <TaskCard key={task._id} task={task} onClick={onTaskClick} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

export default function ProjectBoardPage() {
  const { projectId } = useParams();
  const { activeOrgId, activeRole, user } = useAuth();
  const { socket } = useSocket();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [presence, setPresence] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals & Drawers
  const [showNewTask, setShowNewTask] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'Medium',
    status: 'To Do',
    estimatedHours: 4,
    skillsInput: '',
    milestoneId: '',
  });

  const [selectedTask, setSelectedTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [loadingRecs, setLoadingRecs] = useState(false);

  // AI Breakdown
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [breakdownGoal, setBreakdownGoal] = useState('');
  const [breakdownDrafts, setBreakdownDrafts] = useState([]);
  const [generatingBreakdown, setGeneratingBreakdown] = useState(false);

  // AI Risk Analysis
  const [showRisks, setShowRisks] = useState(false);
  const [riskAnalyses, setRiskAnalyses] = useState([]);
  const [analyzingRisks, setAnalyzingRisks] = useState(false);

  const canManage = ['Owner', 'Admin', 'ProjectManager'].includes(activeRole);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  useEffect(() => {
    if (!activeOrgId || !projectId) return;
    setLoading(true);
    Promise.all([
      api.get(`/projects/${projectId}`),
      api.get(`/tasks?projectId=${projectId}`),
      api.get('/organizations/members'),
    ])
      .then(([pRes, tRes, mRes]) => {
        setProject(pRes.data.data);
        setTasks(tRes.data.data || []);
        setMembers(mRes.data.data || []);
      })
      .finally(() => setLoading(false));
  }, [activeOrgId, projectId]);

  // Socket.IO Project Room & Real-Time Sync
  useEffect(() => {
    if (!socket || !activeOrgId || !projectId) return;

    socket.emit('project:join', { organizationId: activeOrgId, projectId });

    const onCreated = (task) => {
      if (task.projectId === projectId) {
        setTasks((prev) => (prev.some((t) => t._id === task._id) ? prev : [...prev, task]));
      }
    };
    const onUpdated = (task) => {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)));
      setSelectedTask((cur) => (cur?._id === task._id ? task : cur));
    };
    const onDeleted = ({ _id }) => {
      setTasks((prev) => prev.filter((t) => t._id !== _id));
      setSelectedTask((cur) => (cur?._id === _id ? null : cur));
    };
    const onPresence = ({ users }) => setPresence(users || []);
    const onComment = (comment) => {
      setSelectedTask((cur) => {
        if (cur && cur._id === comment.taskId) {
          setComments((prev) =>
            prev.some((c) => c._id === comment._id) ? prev : [...prev, comment]
          );
        }
        return cur;
      });
    };

    socket.on('task:created', onCreated);
    socket.on('task:updated', onUpdated);
    socket.on('task:moved', onUpdated);
    socket.on('task:deleted', onDeleted);
    socket.on('presence:update', onPresence);
    socket.on('comment:added', onComment);

    return () => {
      socket.emit('project:leave', { projectId });
      socket.off('task:created', onCreated);
      socket.off('task:updated', onUpdated);
      socket.off('task:moved', onUpdated);
      socket.off('task:deleted', onDeleted);
      socket.off('presence:update', onPresence);
      socket.off('comment:added', onComment);
    };
  }, [socket, activeOrgId, projectId]);

  const groupedTasks = useMemo(() => {
    const map = Object.fromEntries(COLUMNS.map((c) => [c, []]));
    for (const t of tasks) {
      if (map[t.status]) map[t.status].push(t);
    }
    return map;
  }, [tasks]);

  const handleDragEnd = async ({ active, over }) => {
    if (!over || activeRole === 'Viewer') return;
    const activeTask = tasks.find((t) => t._id === active.id);
    if (!activeTask) return;

    let targetStatus = COLUMNS.includes(over.id)
      ? over.id
      : tasks.find((t) => t._id === over.id)?.status;

    if (!targetStatus || targetStatus === activeTask.status) return;

    const newOrder = (groupedTasks[targetStatus]?.length || 0) * 1000 + 500;
    const prevTasks = tasks;

    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) =>
        t._id === activeTask._id ? { ...t, status: targetStatus, order: newOrder } : t
      )
    );

    try {
      await api.patch(`/tasks/${activeTask._id}/move`, {
        status: targetStatus,
        order: newOrder,
        version: activeTask.version,
      });
    } catch {
      setTasks(prevTasks);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    const requiredSkills = newTask.skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({ name, minProficiency: 2 }));

    await api.post('/tasks', {
      projectId,
      title: newTask.title,
      description: newTask.description,
      priority: newTask.priority,
      status: newTask.status,
      estimatedHours: Number(newTask.estimatedHours),
      milestoneId: newTask.milestoneId || null,
      requiredSkills,
    });

    setShowNewTask(false);
    setNewTask({
      title: '',
      description: '',
      priority: 'Medium',
      status: 'To Do',
      estimatedHours: 4,
      skillsInput: '',
      milestoneId: '',
    });
  };

  const openTaskDetail = async (task) => {
    setSelectedTask(task);
    setRecommendations([]);
    const { data } = await api.get(`/tasks/${task._id}/comments`);
    setComments(data.data || []);
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !selectedTask) return;
    await api.post(`/tasks/${selectedTask._id}/comments`, { content: commentText });
    setCommentText('');
  };

  const handleRecommendAssignees = async () => {
    if (!selectedTask) return;
    setLoadingRecs(true);
    try {
      const { data } = await api.post('/ai/recommend-assignees', {
        projectId,
        taskId: selectedTask._id,
        title: selectedTask.title,
        requiredSkills: selectedTask.requiredSkills || [],
        estimatedHours: selectedTask.estimatedHours || 4,
      });
      setRecommendations(data.data.recommendations || []);
    } finally {
      setLoadingRecs(false);
    }
  };

  const handleAssignUser = async (assigneeId) => {
    if (!selectedTask) return;
    await api.patch(`/tasks/${selectedTask._id}`, { assigneeId: assigneeId || null });
    setRecommendations([]);
  };

  const handleGenerateBreakdown = async (e) => {
    e.preventDefault();
    setGeneratingBreakdown(true);
    try {
      const { data } = await api.post('/ai/breakdown', {
        projectId,
        goalText: breakdownGoal,
        maxTasks: 6,
      });
      setBreakdownDrafts(
        (data.data.tasks || []).map((t) => ({ ...t, selected: true }))
      );
    } finally {
      setGeneratingBreakdown(false);
    }
  };

  const handleApproveBreakdown = async () => {
    const approved = breakdownDrafts
      .filter((t) => t.selected)
      .map(({ selected, ...rest }) => ({ ...rest, aiGenerated: true }));
    if (approved.length === 0) return;

    await api.post('/tasks/batch', { projectId, tasks: approved });
    setShowBreakdown(false);
    setBreakdownDrafts([]);
    setBreakdownGoal('');
  };

  const openRiskPanel = async () => {
    setShowRisks(true);
    const { data } = await api.get(`/ai/risks/${projectId}`);
    setRiskAnalyses(data.data || []);
  };

  const handleRunRiskAnalysis = async () => {
    setAnalyzingRisks(true);
    try {
      const { data } = await api.post('/ai/risks/analyze', { projectId });
      setRiskAnalyses((prev) => [data.data, ...prev]);
    } finally {
      setAnalyzingRisks(false);
    }
  };

  const handleUpdateRiskStatus = async (analysisId, riskItemId, status) => {
    const { data } = await api.patch(`/ai/risks/${analysisId}/items/${riskItemId}`, { status });
    setRiskAnalyses((prev) => prev.map((a) => (a._id === analysisId ? data.data : a)));
  };

  if (loading) return <div className="text-sm text-slate-400">Loading project board...</div>;
  if (!project) return <div className="text-sm text-rose-400">Project not found.</div>;

  return (
    <div className="space-y-5">
      {/* Project Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white">{project.name}</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300">
              {project.status}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{project.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Live Presence */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span>{presence.length || 1} active</span>
          </div>

          <button
            onClick={openRiskPanel}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs font-medium flex items-center gap-1.5"
          >
            <ShieldAlert className="w-4 h-4" /> AI Risk Analysis
          </button>

          {canManage && (
            <button
              onClick={() => setShowBreakdown(true)}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-indigo-500/40 text-indigo-300 text-xs font-medium flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" /> AI Task Breakdown
            </button>
          )}

          {activeRole !== 'Viewer' && (
            <button
              onClick={() => setShowNewTask(true)}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Task
            </button>
          )}
        </div>
      </div>

      {/* Kanban Board */}
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {COLUMNS.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              tasks={groupedTasks[status] || []}
              onTaskClick={openTaskDetail}
            />
          ))}
        </div>
      </DndContext>

      {/* New Task Modal */}
      {showNewTask && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-white">Create Task</h2>
              <button onClick={() => setShowNewTask(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTask} className="space-y-3">
              <input
                required
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                placeholder="Task title"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
              <textarea
                rows={3}
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                placeholder="Description..."
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                  className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white"
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                  <option>Critical</option>
                </select>
                <select
                  value={newTask.status}
                  onChange={(e) => setNewTask({ ...newTask, status: e.target.value })}
                  className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white"
                >
                  {COLUMNS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={newTask.estimatedHours}
                  onChange={(e) => setNewTask({ ...newTask, estimatedHours: e.target.value })}
                  placeholder="Hours"
                  className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white"
                />
              </div>
              <input
                value={newTask.skillsInput}
                onChange={(e) => setNewTask({ ...newTask, skillsInput: e.target.value })}
                placeholder="Required skills (comma separated: React, Node.js)"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTask(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Detail Drawer */}
      {selectedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-end z-50">
          <div className="w-full max-w-xl bg-slate-900 border-l border-slate-800 h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${PRIORITY_BADGE[selectedTask.priority]}`}>
                  {selectedTask.priority}
                </span>
                <h2 className="text-lg font-bold text-white mt-2">{selectedTask.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                {activeRole !== 'Viewer' && (
                  <button
                    onClick={async () => {
                      await api.delete(`/tasks/${selectedTask._id}`);
                      setSelectedTask(null);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-400"
                    title="Delete task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => setSelectedTask(null)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-300 whitespace-pre-wrap">
              {selectedTask.description || 'No description provided.'}
            </p>

            {/* Assignment & AI Recommendations */}
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">Assignee</span>
                {canManage && (
                  <button
                    onClick={handleRecommendAssignees}
                    disabled={loadingRecs}
                    className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {loadingRecs ? 'Analyzing...' : 'AI Suggest Assignees'}
                  </button>
                )}
              </div>

              <select
                disabled={!canManage && selectedTask.assigneeId?._id !== user?.id}
                value={selectedTask.assigneeId?._id || ''}
                onChange={(e) => handleAssignUser(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId._id} value={m.userId._id}>
                    {m.userId.name} ({m.role})
                  </option>
                ))}
              </select>

              {recommendations.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <p className="text-[11px] uppercase tracking-wider text-indigo-300 font-semibold">
                    AI Recommendations (Advisory)
                  </p>
                  {recommendations.map((rec) => (
                    <div
                      key={rec.userId}
                      className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-white">{rec.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                            {rec.compositeScore}% match
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{rec.rationale}</p>
                        {rec.warning && (
                          <p className="text-[11px] text-amber-400">{rec.warning}</p>
                        )}
                      </div>
                      <button
                        onClick={() => handleAssignUser(rec.userId)}
                        className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs shrink-0 flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" /> Assign
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="space-y-3 pt-2 border-t border-slate-800">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-400" /> Comments ({comments.length})
              </h3>
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {comments.map((c) => (
                  <div key={c._id} className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-xs">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span className="font-semibold text-slate-200">{c.authorId?.name}</span>
                      <span>{new Date(c.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-slate-300">{c.content}</p>
                  </div>
                ))}
              </div>

              {activeRole !== 'Viewer' && (
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment..."
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI Task Breakdown Modal */}
      {showBreakdown && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" /> AI Task Breakdown
              </h2>
              <button onClick={() => setShowBreakdown(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateBreakdown} className="flex gap-2">
              <input
                required
                value={breakdownGoal}
                onChange={(e) => setBreakdownGoal(e.target.value)}
                placeholder="Describe feature or milestone to decompose into tasks..."
                className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                disabled={generatingBreakdown}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shrink-0"
              >
                {generatingBreakdown ? 'Generating...' : 'Generate'}
              </button>
            </form>

            {breakdownDrafts.length > 0 && (
              <div className="space-y-3">
                {breakdownDrafts.map((t, idx) => (
                  <label
                    key={idx}
                    className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={t.selected}
                      onChange={(e) => {
                        const next = [...breakdownDrafts];
                        next[idx] = { ...t, selected: e.target.checked };
                        setBreakdownDrafts(next);
                      }}
                      className="mt-1"
                    />
                    <div className="flex-1 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white text-sm">{t.title}</span>
                        <span className="text-slate-400">
                          {t.priority} · {t.estimatedHours}h
                        </span>
                      </div>
                      <p className="text-slate-400">{t.description}</p>
                    </div>
                  </label>
                ))}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={handleApproveBreakdown}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium"
                  >
                    Approve & Add Selected Tasks
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* AI Risk Analysis Drawer */}
      {showRisks && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-end z-50">
          <div className="w-full max-w-xl bg-slate-900 border-l border-slate-800 h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" /> AI Project Risk Analysis
              </h2>
              <button onClick={() => setShowRisks(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {canManage && (
              <button
                onClick={handleRunRiskAnalysis}
                disabled={analyzingRisks}
                className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-medium"
              >
                {analyzingRisks ? 'Analyzing Project Telemetry...' : 'Run New Risk Analysis'}
              </button>
            )}

            {riskAnalyses.length === 0 ? (
              <p className="text-sm text-slate-400">No risk analyses run yet for this project.</p>
            ) : (
              riskAnalyses.map((analysis) => (
                <div
                  key={analysis._id}
                  className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3"
                >
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>{new Date(analysis.createdAt).toLocaleString()}</span>
                    <span>{analysis.usedFallback ? 'Telemetry Engine' : 'Gemini AI'}</span>
                  </div>
                  <p className="text-sm text-slate-200">{analysis.summary}</p>
                  <div className="space-y-2">
                    {analysis.risks.map((r) => (
                      <div key={r._id} className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{r.title}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full ${PRIORITY_BADGE[r.severity]}`}>
                            {r.severity}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{r.evidence}</p>
                        <p className="text-xs text-emerald-300">Mitigation: {r.mitigation}</p>
                        {canManage && (
                          <select
                            value={r.status}
                            onChange={(e) =>
                              handleUpdateRiskStatus(analysis._id, r._id, e.target.value)
                            }
                            className="mt-1 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                          >
                            <option>Open</option>
                            <option>Acknowledged</option>
                            <option>Mitigated</option>
                            <option>Dismissed</option>
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
