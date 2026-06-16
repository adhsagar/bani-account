import { useState, useEffect, useRef } from 'react';
import { userAPI } from '../api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineCamera, HiOutlineTrash } from 'react-icons/hi';
import { formatLabel } from '../utils/formatLabel';
import SecureImage from '../components/SecureImage';

function Avatar({ user, size = 40 }) {
  const initials = user?.full_name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'U';

  if (user?.avatar_url) {
    return (
      <SecureImage
        filePath={user.avatar_url}
        alt={user.full_name}
        style={{
          width: size, height: size, borderRadius: '50%',
          objectFit: 'cover', flexShrink: 0,
          border: '2px solid var(--gray-200)'
        }}
      />
    );
  }

  const colors = ['var(--primary-500)', 'var(--success-500)', 'var(--warning-500)', 'var(--danger-500)'];
  const color = colors[(user?.id || 0) % colors.length];

  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: color, color: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size < 36 ? '12px' : '14px', fontWeight: 700,
      flexShrink: 0, letterSpacing: '0.5px'
    }}>
      {initials}
    </div>
  );
}

export default function UsersPage() {
  const { user: currentUser, refreshUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const fileInputRef = useRef(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);

  const [formData, setFormData] = useState({
    username: '', full_name: '', email: '',
    phone: '', password: '', role: 'staff', active: true
  });

  useEffect(() => { loadUsers(); }, []);

  async function loadUsers() {
    try {
      const res = await userAPI.list();
      setUsers(res.data || []);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }

  function openAddForm() {
    setEditingUser(null);
    setFormData({ username: '', full_name: '', email: '', phone: '', password: '', role: 'staff', active: true });
    setAvatarPreview(null);
    setAvatarFile(null);
    setShowForm(true);
  }

  function handleEdit(u) {
    setEditingUser(u);
    setFormData({
      username: u.username, full_name: u.full_name,
      email: u.email || '', phone: u.phone || '',
      password: '', role: u.role, active: u.active
    });
    setAvatarPreview(u.avatar_url || null);
    setAvatarFile(null);
    setShowForm(true);
  }

  function handleAvatarSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Photo must be under 2 MB');
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!formData.username || !formData.full_name) {
      toast.error('Username and Full Name are required');
      return;
    }
    if (!editingUser && !formData.password) {
      toast.error('Password is required for new users');
      return;
    }

    setSaving(true);
    try {
      let savedUser;
      if (editingUser) {
        const res = await userAPI.update(editingUser.id, formData);
        savedUser = res.data;
        toast.success('User updated!');
      } else {
        const res = await userAPI.create(formData);
        savedUser = res.data;
        toast.success('User created!');
      }

      // Upload avatar if a file was selected
      if (avatarFile && savedUser?.id) {
        setAvatarUploading(true);
        try {
          await userAPI.uploadAvatar(savedUser.id, avatarFile);
          // If editing the currently logged-in user, refresh the auth context
          if (savedUser.id === currentUser?.id) await refreshUser();
        } catch {
          toast.error('User saved but photo upload failed');
        } finally {
          setAvatarUploading(false);
        }
      }

      setShowForm(false);
      setAvatarFile(null);
      setAvatarPreview(null);
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Operation failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!editingUser) { setAvatarPreview(null); setAvatarFile(null); return; }
    try {
      await userAPI.removeAvatar(editingUser.id);
      setAvatarPreview(null);
      setAvatarFile(null);
      if (editingUser.id === currentUser?.id) await refreshUser();
      loadUsers();
      toast.success('Photo removed');
    } catch {
      toast.error('Failed to remove photo');
    }
  }

  const roleLabels = {
    super_admin: 'Owner', admin: 'Manager',
    staff: 'Counter Staff', accountant: 'Accountant', viewer: 'Viewer'
  };

  const roleBadgeClass = {
    super_admin: 'badge-danger', admin: 'badge-warning',
    staff: 'badge-primary', accountant: 'badge-success', viewer: 'badge-secondary'
  };

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Users &amp; Roles</h1>
          <p className="page-description">Manage staff access permissions and login accounts</p>
        </div>
        <button className="btn btn-primary" onClick={openAddForm}>
          <HiOutlinePlus /> Add User
        </button>
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading-spinner"><div className="spinner"></div></div>
          ) : (
            <div className="table-container" style={{ border: 'none' }}>
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Contact</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                          <Avatar user={u} size={38} />
                          <span className="font-bold">{u.full_name}</span>
                        </div>
                      </td>
                      <td className="text-muted">@{u.username}</td>
                      <td>
                        <span className={`badge ${roleBadgeClass[u.role] || 'badge-secondary'}`}>
                          {roleLabels[u.role] || formatLabel(u.role)}
                        </span>
                      </td>
                      <td className="text-muted" style={{ fontSize: 'var(--font-size-sm)' }}>
                        {u.email || u.phone || '—'}
                      </td>
                      <td>
                        <span className={`badge ${u.active ? 'badge-success' : 'badge-danger'}`}>
                          {u.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(u)}>
                          Edit / Role
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── User Form Modal ── */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <h3 className="modal-title">{editingUser ? 'Edit User' : 'Add New User'}</h3>
              <button className="modal-close" onClick={() => setShowForm(false)}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSubmit}>

                {/* ── Avatar picker ── */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', marginBottom: 'var(--space-5)' }}>
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    {avatarPreview ? (
                      <img
                        src={avatarPreview}
                        alt="Preview"
                        style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--primary-200)' }}
                      />
                    ) : (
                      <div style={{
                        width: 72, height: 72, borderRadius: '50%',
                        background: 'var(--gray-100)', border: '2px dashed var(--gray-300)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'var(--gray-400)', fontSize: '24px'
                      }}>
                        <HiOutlineCamera />
                      </div>
                    )}
                  </div>

                  <div>
                    <div style={{ marginBottom: 'var(--space-2)', fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
                      Profile Photo <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>(optional)</span>
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <HiOutlineCamera /> {avatarPreview ? 'Change Photo' : 'Upload Photo'}
                      </button>
                      {avatarPreview && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={handleRemoveAvatar}
                          style={{ color: 'var(--danger-600)' }}>
                          <HiOutlineTrash /> Remove
                        </button>
                      )}
                    </div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: 'var(--space-1)' }}>
                      JPG or PNG · Max 2 MB
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png"
                      style={{ display: 'none' }}
                      onChange={handleAvatarSelect}
                    />
                  </div>
                </div>

                {/* ── Form fields ── */}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Username <span className="required">*</span></label>
                    <input
                      className="form-input"
                      value={formData.username}
                      onChange={e => setFormData(p => ({ ...p, username: e.target.value }))}
                      disabled={!!editingUser}
                      autoFocus
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Full Name <span className="required">*</span></label>
                    <input
                      className="form-input"
                      value={formData.full_name}
                      onChange={e => setFormData(p => ({ ...p, full_name: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input className="form-input" type="email" value={formData.email}
                      onChange={e => setFormData(p => ({ ...p, email: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input className="form-input" value={formData.phone}
                      onChange={e => setFormData(p => ({ ...p, phone: e.target.value }))} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">
                      Password {editingUser && <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>(leave blank to keep)</span>}
                      {!editingUser && <span className="required"> *</span>}
                    </label>
                    <input className="form-input" type="password" value={formData.password}
                      onChange={e => setFormData(p => ({ ...p, password: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Role</label>
                    <select className="form-select" value={formData.role}
                      onChange={e => setFormData(p => ({ ...p, role: e.target.value }))}>
                      <option value="super_admin">Owner</option>
                      <option value="admin">Manager</option>
                      <option value="staff">Counter User (Staff)</option>
                      <option value="accountant">Accountant</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </div>
                </div>

                {editingUser && (
                  <div className="form-group">
                    <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={formData.active}
                        onChange={e => setFormData(p => ({ ...p, active: e.target.checked }))} />
                      Account Active
                    </label>
                  </div>
                )}

                <div className="modal-footer" style={{ padding: 0, border: 'none', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving || avatarUploading}>
                    {saving || avatarUploading
                      ? (avatarUploading ? 'Uploading photo...' : 'Saving...')
                      : editingUser ? 'Update User' : 'Create User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
