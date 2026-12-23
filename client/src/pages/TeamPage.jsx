import { useEffect, useState } from 'react';
import { UserPlus, Users, Trash2, Copy, Check } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function TeamPage() {
  const { activeOrgId, activeRole, user } = useAuth();
  const [members, setMembers] = useState([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [inviteToken, setInviteToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [acceptTokenInput, setAcceptTokenInput] = useState('');
  const [msg, setMsg] = useState('');

  const isAdmin = ['Owner', 'Admin'].includes(activeRole);

  const loadMembers = () => {
    api.get('/organizations/members').then((res) => setMembers(res.data.data || []));
  };

  useEffect(() => {
    if (activeOrgId) loadMembers();
  }, [activeOrgId]);

  const handleInvite = async (e) => {
    e.preventDefault();
    setMsg('');
    const { data } = await api.post('/organizations/invitations', {
      email: inviteEmail,
      role: inviteRole,
    });
    setInviteToken(data.data.inviteToken);
    setInviteEmail('');
    setMsg('Invitation generated! Share the invite token with your teammate.');
  };

  const handleRoleChange = async (memberId, role) => {
    await api.patch(`/organizations/members/${memberId}`, { role });
    loadMembers();
  };

  const handleRemove = async (memberId) => {
    await api.delete(`/organizations/members/${memberId}`);
    loadMembers();
  };

  const handleAcceptInvite = async (e) => {
    e.preventDefault();
    await api.post('/organizations/invitations/accept', { token: acceptTokenInput });
    setAcceptTokenInput('');
    window.location.reload();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Team & Organization</h1>
        <p className="text-sm text-slate-400">
          Manage organization roles, weekly capacity, and active workload utilization.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {isAdmin && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-indigo-400" /> Invite Team Member
            </h2>
            <form onSubmit={handleInvite} className="flex flex-wrap gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="flex-1 min-w-[180px] bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              >
                <option value="Member">Member</option>
                <option value="ProjectManager">ProjectManager</option>
                <option value="Admin">Admin</option>
                <option value="Viewer">Viewer</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
              >
                Invite
              </button>
            </form>

            {msg && <p className="text-xs text-emerald-400">{msg}</p>}
            {inviteToken && (
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg flex items-center justify-between gap-2">
                <code className="text-xs text-indigo-300 truncate">{inviteToken}</code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(inviteToken);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="text-xs text-slate-300 hover:text-white flex items-center gap-1 shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy
                </button>
              </div>
            )}
          </div>
        )}

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-white">Join Another Organization</h2>
          <form onSubmit={handleAcceptInvite} className="flex gap-2">
            <input
              required
              value={acceptTokenInput}
              onChange={(e) => setAcceptTokenInput(e.target.value)}
              placeholder="Paste invitation token..."
              className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium"
            >
              Join Org
            </button>
          </form>
        </div>
      </div>

      {/* Members Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-400" />
          <h2 className="text-base font-semibold text-white">
            Organization Members ({members.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Availability</th>
                <th className="px-4 py-3">Active Workload</th>
                {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {members.map((m) => {
                const util = m.workload?.utilizationPct || 0;
                return (
                  <tr key={m._id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">
                        {m.userId?.name}{' '}
                        {m.userId?._id === user?.id && (
                          <span className="text-[11px] text-indigo-400">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400">{m.userId?.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {isAdmin && m.role !== 'Owner' ? (
                        <select
                          value={m.role}
                          onChange={(e) => handleRoleChange(m._id, e.target.value)}
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                        >
                          <option value="Admin">Admin</option>
                          <option value="ProjectManager">ProjectManager</option>
                          <option value="Member">Member</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                          {m.role}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300">
                      {m.availabilityStatus} ({m.weeklyCapacityHours}h/wk)
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              util > 100
                                ? 'bg-rose-500'
                                : util > 75
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, util)}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-300">
                          {m.workload?.activeHours || 0}h ({util}%)
                        </span>
                      </div>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        {m.role !== 'Owner' && (
                          <button
                            onClick={() => handleRemove(m._id)}
                            className="text-slate-400 hover:text-rose-400 p-1"
                            title="Remove member"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
