import { useEffect, useState } from 'react';
import { Award, Plus, Trash2, BadgeCheck, Save } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function SkillsPage() {
  const { activeOrgId, activeRole, user } = useAuth();
  const [profiles, setProfiles] = useState([]);
  const [mySkills, setMySkills] = useState([]);
  const [myBio, setMyBio] = useState('');
  const [newSkill, setNewSkill] = useState({
    name: '',
    category: 'Technical',
    proficiency: 3,
    yearsExperience: 1,
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const canVerify = ['Owner', 'Admin', 'ProjectManager'].includes(activeRole);

  const loadAll = async () => {
    const [allRes, myRes] = await Promise.all([
      api.get('/skills'),
      api.get('/skills/me'),
    ]);
    setProfiles(allRes.data.data || []);
    setMySkills(myRes.data.data?.skills || []);
    setMyBio(myRes.data.data?.bio || '');
  };

  useEffect(() => {
    if (activeOrgId) loadAll();
  }, [activeOrgId]);

  const handleAddSkill = (e) => {
    e.preventDefault();
    if (!newSkill.name.trim()) return;
    setMySkills((prev) => [
      ...prev.filter((s) => s.name.toLowerCase() !== newSkill.name.trim().toLowerCase()),
      { ...newSkill, name: newSkill.name.trim() },
    ]);
    setNewSkill({ name: '', category: 'Technical', proficiency: 3, yearsExperience: 1 });
  };

  const handleSave = async () => {
    setSaving(true);
    setMsg('');
    try {
      await api.put('/skills/me', { bio: myBio, skills: mySkills });
      setMsg('Skill profile saved!');
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVerify = async (userId, skillId) => {
    await api.patch(`/skills/${userId}/skills/${skillId}/verify`);
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Team Skill Profiles</h1>
        <p className="text-sm text-slate-400">
          Maintain your skill inventory and proficiency levels for intelligent task recommendations.
        </p>
      </div>

      {/* My Skill Profile Editor */}
      {activeRole !== 'Viewer' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-indigo-400" /> My Skill Profile ({user?.name})
            </h2>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium flex items-center gap-2"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>

          {msg && <p className="text-xs text-emerald-400">{msg}</p>}

          <input
            value={myBio}
            onChange={(e) => setMyBio(e.target.value)}
            placeholder="Short role bio (e.g., Full-stack engineer specializing in React & Node.js)"
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
          />

          <form onSubmit={handleAddSkill} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <input
              value={newSkill.name}
              onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
              placeholder="Skill (e.g. React, MongoDB)"
              className="sm:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            />
            <select
              value={newSkill.category}
              onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            >
              <option>Technical</option>
              <option>Design</option>
              <option>DevOps</option>
              <option>QA</option>
              <option>Management</option>
            </select>
            <select
              value={newSkill.proficiency}
              onChange={(e) => setNewSkill({ ...newSkill, proficiency: Number(e.target.value) })}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            >
              <option value={1}>L1 - Beginner</option>
              <option value={2}>L2 - Basic</option>
              <option value={3}>L3 - Intermediate</option>
              <option value={4}>L4 - Advanced</option>
              <option value={5}>L5 - Expert</option>
            </select>
            <button
              type="submit"
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg px-3 py-2 text-sm text-indigo-300 font-medium flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {mySkills.map((s) => (
              <div
                key={s.name}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs"
              >
                <span className="font-medium text-white">{s.name}</span>
                <span className="text-indigo-400">L{s.proficiency}</span>
                {s.verifiedBy && <BadgeCheck className="w-3.5 h-3.5 text-emerald-400" />}
                <button
                  onClick={() =>
                    setMySkills((prev) => prev.filter((item) => item.name !== s.name))
                  }
                  className="text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Organization Skill Directory */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {profiles.map((p) => (
          <div key={p._id} className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="font-semibold text-white">{p.userId?.name}</h3>
                <p className="text-xs text-slate-400">{p.bio || 'No bio added'}</p>
              </div>
              <span className="text-xs text-slate-400">{p.skills?.length || 0} skills</span>
            </div>

            <div className="flex flex-wrap gap-2 mt-3">
              {(p.skills || []).map((s) => (
                <button
                  key={s._id || s.name}
                  type="button"
                  disabled={!canVerify}
                  onClick={() => canVerify && s._id && handleToggleVerify(p.userId._id, s._id)}
                  title={canVerify ? 'Click to verify/unverify skill' : ''}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition ${
                    s.verifiedBy
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  <span>{s.name}</span>
                  <span className="opacity-75">L{s.proficiency}</span>
                  {s.verifiedBy && <BadgeCheck className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
