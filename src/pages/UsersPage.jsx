import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { DEPARTMENTS, ROLE_LABELS } from '../constants/helpdesk.js';
import { Modal } from '../components/Modal.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { validateEmail } from '../utils/validation.js';

export function UsersPage() {
  const { members, teams, invitations, updateMember, sendInvitation } = useAppData();
  const { showToast } = useToast();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', role: 'engineer', department: 'IT Support', teamId: '' });

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!validateEmail(inviteForm.email)) {
      showToast('Enter a valid email address.', 'error');
      return;
    }
    try {
      await sendInvitation(inviteForm);
      setInviteOpen(false);
      setInviteForm({ email: '', role: 'engineer', department: 'IT Support', teamId: '' });
      showToast('Organization invitation recorded.');
    } catch (err) {
      showToast(err?.message || 'Unable to send invitation.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
            User management
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
            Assign authorized roles, teams, and account status across your organization.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium whitespace-nowrap self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          Invite member
        </button>
      </div>

      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E1E7EF] dark:border-[#293953] text-xs font-medium text-[#64748B] dark:text-[#AAB7CE]">
                <th className="px-5 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Availability</th>
                <th className="px-5 py-3 text-right">Account</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E7EF] dark:divide-[#293953] text-sm">
              {members.map((m) => (
                <tr key={m.uid}>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-[#17233D] dark:text-white">{m.displayName}</div>
                    <div className="text-xs text-[#64748B] dark:text-[#AAB7CE]">{m.email}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      aria-label={`Role for ${m.displayName}`}
                      value={m.role}
                      onChange={async (e) => {
                        const nextRole = e.target.value;
                        try {
                          await updateMember(m.uid, { role: nextRole });
                          showToast(`Updated ${m.displayName} to ${ROLE_LABELS[nextRole]}.`);
                        } catch (err) {
                          showToast(err, 'error');
                        }
                      }}
                      className="h-9 px-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-xs"
                    >
                      <option value="employee">Employee</option>
                      <option value="engineer">IT Support Engineer</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      aria-label={`Team for ${m.displayName}`}
                      value={m.teamId || ''}
                      onChange={async (e) => {
                        try {
                          await updateMember(m.uid, { teamId: e.target.value });
                          showToast(`Updated team for ${m.displayName}.`);
                        } catch (err) {
                          showToast(err, 'error');
                        }
                      }}
                      className="h-9 px-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-xs"
                    >
                      <option value="">None</option>
                      {teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#64748B] dark:text-[#AAB7CE]">
                    {m.availability || 'Available'}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await updateMember(m.uid, { active: m.active === false });
                          showToast(`${m.displayName} ${m.active === false ? 'activated' : 'deactivated'}.`);
                        } catch (err) {
                          showToast(err, 'error');
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                        m.active !== false
                          ? 'bg-[#E7F6EC] text-[#15803D] dark:bg-[#0F2F1D] dark:text-[#86EFAC]'
                          : 'bg-[#FEE9E7] text-[#B42318] dark:bg-[#3D1816] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {m.active !== false ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {invitations.length > 0 && (
        <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#17233D] dark:text-white mb-3">
            Pending invitations
          </h2>
          <div className="divide-y divide-[#E1E7EF] dark:divide-[#293953] text-sm">
            {invitations.map((inv) => (
              <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium text-[#17233D] dark:text-white">{inv.email}</span>
                  <span className="text-xs text-[#64748B] dark:text-[#AAB7CE] ml-2">
                    {ROLE_LABELS[inv.role] || inv.role} · {inv.department}
                  </span>
                </div>
                <span className="text-xs font-medium text-[#B45309] capitalize">{inv.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite team member" subtitle="Email delivery requires external email configuration; invitations are stored in Firestore.">
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label htmlFor="inv-email" className="block text-xs font-medium mb-1">Work email *</label>
            <input
              id="inv-email"
              type="email"
              required
              value={inviteForm.email}
              onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-role" className="block text-xs font-medium mb-1">Role</label>
              <select
                id="inv-role"
                value={inviteForm.role}
                onChange={(e) => setInviteForm((f) => ({ ...f, role: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                <option value="employee">Employee</option>
                <option value="engineer">IT Support Engineer</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <label htmlFor="inv-dept" className="block text-xs font-medium mb-1">Department</label>
              <select
                id="inv-dept"
                value={inviteForm.department}
                onChange={(e) => setInviteForm((f) => ({ ...f, department: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setInviteOpen(false)} className="px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#4D54D6] text-white text-sm font-medium">
              Create invitation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
