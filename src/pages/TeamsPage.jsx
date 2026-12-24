import { useMemo, useState } from 'react';
import { Plus, Users, Edit3 } from 'lucide-react';
import { TICKET_CATEGORIES } from '../constants/helpdesk.js';
import { Modal } from '../components/Modal.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { computeTeamStats } from '../utils/workflow.js';

export function TeamsPage() {
  const { teams, members, tickets, upsertTeam } = useAppData();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ teamId: '', name: '', description: '', categories: [], active: true });

  const statsByTeamId = useMemo(() => {
    const map = new Map();
    for (const s of computeTeamStats({ teams, members, tickets })) {
      map.set(s.teamId, s);
    }
    return map;
  }, [teams, members, tickets]);

  const openEditor = (team = null) => {
    if (team) {
      setForm({
        teamId: team.teamId,
        name: team.name || '',
        description: team.description || '',
        categories: Array.isArray(team.categories) ? team.categories : [],
        active: team.active !== false,
      });
    } else {
      setForm({ teamId: '', name: '', description: '', categories: [], active: true });
    }
    setModalOpen(true);
  };

  const toggleCategory = (cat) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return;
    try {
      await upsertTeam({
        teamId: form.teamId || undefined,
        name: form.name.trim(),
        description: form.description.trim(),
        categories: form.categories,
        active: form.active !== false,
      });
      setModalOpen(false);
      setForm({ teamId: '', name: '', description: '', categories: [], active: true });
      showToast(form.teamId ? 'Support team updated.' : 'Support team saved.');
    } catch (err) {
      showToast(err?.message || 'Unable to save team.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
            Support teams
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
            Configure IT teams and category routing used by intelligent ticket assignment.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEditor(null)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add team
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {teams.map((team) => {
          const stat = statsByTeamId.get(team.teamId) || {
            activeMembersCount: 0,
            activeEngineersCount: 0,
            availableEngineersCount: 0,
            inactiveMembersCount: 0,
            openTicketsCount: 0,
            unassignedTicketsCount: 0,
          };
          return (
            <div
              key={team.teamId}
              className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-lg bg-[#EEEDFF] dark:bg-[#23265A] text-[#4D54D6] dark:text-[#C7CBFF] flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#AAB7CE] tabular-nums">
                      {stat.openTicketsCount} open
                      {stat.unassignedTicketsCount > 0 ? ` · ${stat.unassignedTicketsCount} unassigned` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditor(team)}
                      aria-label={`Edit ${team.name}`}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#17233D] dark:hover:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h2 className="text-base font-semibold text-[#17233D] dark:text-white mt-3">
                  {team.name}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mt-1">
                  {team.description || 'IT support routing group.'}
                </p>
                <div className="mt-3 text-xs text-[#64748B] dark:text-[#AAB7CE]">
                  Categories: <span className="text-[#17233D] dark:text-[#E2E8F0]">{(team.categories || []).join(', ') || 'General'}</span>
                </div>
              </div>
              <div className="pt-3 border-t border-[#E1E7EF] dark:border-[#293953] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#64748B] dark:text-[#AAB7CE] tabular-nums">
                  {stat.activeEngineersCount} {stat.activeEngineersCount === 1 ? 'engineer' : 'engineers'}
                  {` · ${stat.availableEngineersCount} available`}
                  {stat.inactiveMembersCount > 0 ? ` · ${stat.inactiveMembersCount} inactive` : ''}
                </span>
                <span
                  className={
                    team.active !== false
                      ? 'text-[#087F83] dark:text-[#5EEAD4] font-medium'
                      : 'text-[#B45309] dark:text-[#FCD34D] font-medium'
                  }
                >
                  {team.active !== false ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.teamId ? 'Edit support team' : 'Create support team'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="team-name" className="block text-xs font-medium mb-1">Team name *</label>
            <input
              id="team-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Cloud & Infrastructure"
              className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label htmlFor="team-desc" className="block text-xs font-medium mb-1">Description</label>
            <input
              id="team-desc"
              type="text"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <span className="block text-xs font-medium mb-2">Routed categories</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
              {TICKET_CATEGORIES.map((c) => (
                <label key={c} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.categories.includes(c)}
                    onChange={() => toggleCategory(c)}
                  />
                  <span>{c}</span>
                </label>
              ))}
            </div>
          </div>
          {form.teamId && (
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={form.active !== false}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
              />
              <span>Team is active for automatic ticket routing</span>
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#4D54D6] text-white text-sm font-medium">
              Save team
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
