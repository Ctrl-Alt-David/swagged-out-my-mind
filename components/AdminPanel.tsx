"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatDate, initials, type AdminUser } from "@/lib/types";

type Props = { users: AdminUser[]; currentUserId: string };

type CreateForm = {
  name: string;
  handle: string;
  email: string;
  password: string;
  isAdmin: boolean;
};

type EditForm = {
  name: string;
  handle: string;
  email: string;
  bio: string;
  password: string;
  isAdmin: boolean;
};

const EMPTY_CREATE: CreateForm = {
  name: "",
  handle: "",
  email: "",
  password: "",
  isAdmin: false,
};

export function AdminPanel({ users, currentUserId }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [create, setCreate] = useState<CreateForm>(EMPTY_CREATE);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState<EditForm | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const adminCount = users.filter((u) => u.isAdmin).length;
  const totalPosts = users.reduce((sum, u) => sum + u.postCount, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.handle, u.email].some((v) => v.toLowerCase().includes(q))
    );
  }, [query, users]);

  async function api(url: string, init: RequestInit): Promise<boolean> {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const ok = await api("/api/admin/users", {
      method: "POST",
      body: JSON.stringify(create),
    });
    if (ok) {
      setNotice(`@${create.handle.trim().toLowerCase()} added.`);
      setCreate(EMPTY_CREATE);
      setShowCreate(false);
    }
  }

  function startEdit(u: AdminUser) {
    setEditingId(u.id);
    setEdit({
      name: u.name,
      handle: u.handle,
      email: u.email,
      bio: u.bio,
      password: "",
      isAdmin: u.isAdmin,
    });
    setConfirmDeleteId(null);
    setError(null);
    setNotice(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEdit(null);
  }

  async function saveEdit(e: React.FormEvent, id: string) {
    e.preventDefault();
    if (busy || !edit) return;
    const payload: Record<string, unknown> = {
      name: edit.name,
      handle: edit.handle,
      email: edit.email,
      bio: edit.bio,
    };
    if (edit.password !== "") payload.password = edit.password;
    if (id !== currentUserId) payload.isAdmin = edit.isAdmin;

    const ok = await api(`/api/admin/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    if (ok) {
      setNotice(`@${edit.handle.trim().toLowerCase()} updated.`);
      cancelEdit();
    }
  }

  async function deleteUser(u: AdminUser) {
    if (busy) return;
    const ok = await api(`/api/admin/users/${u.id}`, { method: "DELETE" });
    if (ok) {
      setNotice(`@${u.handle} deleted.`);
      setConfirmDeleteId(null);
      if (editingId === u.id) cancelEdit();
    }
  }

  return (
    <div className="admin">
      <div className="admin-stats">
        <div className="admin-stat">
          <b>{users.length}</b>
          <span>Accounts</span>
        </div>
        <div className="admin-stat">
          <b>{adminCount}</b>
          <span>Admins</span>
        </div>
        <div className="admin-stat">
          <b>{totalPosts}</b>
          <span>Posts</span>
        </div>
      </div>

      <div className="admin-toolbar">
        <input
          className="input admin-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, handle or email"
          aria-label="Search accounts"
        />
        <button
          type="button"
          className="btn btn-acid"
          onClick={() => {
            setShowCreate((v) => !v);
            setError(null);
            setNotice(null);
          }}
        >
          {showCreate ? "Close" : "+ Add account"}
        </button>
      </div>

      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="success-box" role="status">
          {notice}
        </div>
      ) : null}

      {showCreate ? (
        <form className="admin-card admin-create" onSubmit={createUser}>
          <span className="kicker">New account</span>
          <h2 className="admin-card-title">Add someone</h2>
          <div className="admin-grid">
            <div className="field">
              <label className="label" htmlFor="new-name">
                Name
              </label>
              <input
                id="new-name"
                className="input"
                value={create.name}
                onChange={(e) => setCreate({ ...create, name: e.target.value })}
                autoComplete="off"
                required
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="new-handle">
                Handle
              </label>
              <input
                id="new-handle"
                className="input"
                value={create.handle}
                onChange={(e) =>
                  setCreate({
                    ...create,
                    handle: e.target.value.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase(),
                  })
                }
                autoComplete="off"
                required
              />
              <div className="field-hint">Letters, numbers, underscore · 3–20 characters</div>
            </div>
            <div className="field">
              <label className="label" htmlFor="new-email">
                Email
              </label>
              <input
                id="new-email"
                className="input"
                type="email"
                value={create.email}
                onChange={(e) => setCreate({ ...create, email: e.target.value })}
                autoComplete="off"
                required
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="new-password">
                Password
              </label>
              <input
                id="new-password"
                className="input"
                type="password"
                value={create.password}
                onChange={(e) => setCreate({ ...create, password: e.target.value })}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
          </div>
          <label className="admin-check">
            <input
              type="checkbox"
              checked={create.isAdmin}
              onChange={(e) => setCreate({ ...create, isAdmin: e.target.checked })}
            />
            Give admin access
          </label>
          <div className="admin-form-actions">
            <button type="submit" className="btn btn-acid" disabled={busy}>
              {busy ? "Working…" : "Create account"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="admin-list">
        {filtered.map((u) => {
          const isSelf = u.id === currentUserId;
          const isEditing = editingId === u.id && edit !== null;
          return (
            <div className="admin-card admin-user" key={u.id}>
              <div className="admin-user-row">
                <div className="admin-avatar" aria-hidden="true">
                  {u.avatar ? (
                    <img src={u.avatar} alt="" />
                  ) : (
                    initials(u.name)
                  )}
                </div>
                <div className="admin-user-info">
                  <div className="admin-user-name">
                    {u.name}
                    {u.isAdmin ? <span className="admin-badge">Admin</span> : null}
                    {isSelf ? (
                      <span className="admin-badge admin-badge-you">You</span>
                    ) : null}
                  </div>
                  <div className="admin-user-meta">
                    <span>@{u.handle}</span>
                    <span>{u.email}</span>
                  </div>
                  <div className="admin-user-stats">
                    {u.postCount} {u.postCount === 1 ? "post" : "posts"} · joined{" "}
                    {formatDate(u.createdAt)}
                  </div>
                </div>
                <div className="admin-user-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => (isEditing ? cancelEdit() : startEdit(u))}
                  >
                    {isEditing ? "Close" : "Edit"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm admin-danger"
                    disabled={isSelf || busy}
                    title={isSelf ? "You can't delete your own account" : undefined}
                    onClick={() => {
                      setConfirmDeleteId(u.id);
                      setError(null);
                      setNotice(null);
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {confirmDeleteId === u.id ? (
                <div className="admin-confirm">
                  <span>
                    Delete @{u.handle} and all their posts, comments, likes and saves?
                    This can&apos;t be undone.
                  </span>
                  <div className="admin-form-actions">
                    <button
                      type="button"
                      className="btn btn-sm admin-danger-solid"
                      disabled={busy}
                      onClick={() => deleteUser(u)}
                    >
                      {busy ? "Deleting…" : "Delete forever"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}

              {isEditing && edit ? (
                <form className="admin-edit" onSubmit={(e) => saveEdit(e, u.id)}>
                  <div className="admin-grid">
                    <div className="field">
                      <label className="label" htmlFor={`edit-name-${u.id}`}>
                        Name
                      </label>
                      <input
                        id={`edit-name-${u.id}`}
                        className="input"
                        value={edit.name}
                        onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                        autoComplete="off"
                        required
                      />
                    </div>
                    <div className="field">
                      <label className="label" htmlFor={`edit-handle-${u.id}`}>
                        Handle
                      </label>
                      <input
                        id={`edit-handle-${u.id}`}
                        className="input"
                        value={edit.handle}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            handle: e.target.value
                              .replace(/[^a-zA-Z0-9_]/g, "")
                              .toLowerCase(),
                          })
                        }
                        autoComplete="off"
                        required
                      />
                    </div>
                    <div className="field">
                      <label className="label" htmlFor={`edit-email-${u.id}`}>
                        Email
                      </label>
                      <input
                        id={`edit-email-${u.id}`}
                        className="input"
                        type="email"
                        value={edit.email}
                        onChange={(e) => setEdit({ ...edit, email: e.target.value })}
                        autoComplete="off"
                        required
                      />
                    </div>
                    <div className="field">
                      <label className="label" htmlFor={`edit-password-${u.id}`}>
                        Reset password
                      </label>
                      <input
                        id={`edit-password-${u.id}`}
                        className="input"
                        type="password"
                        value={edit.password}
                        onChange={(e) => setEdit({ ...edit, password: e.target.value })}
                        placeholder="New password (leave blank to keep)"
                        autoComplete="new-password"
                        minLength={6}
                      />
                    </div>
                    <div className="field admin-field-wide">
                      <label className="label" htmlFor={`edit-bio-${u.id}`}>
                        Bio
                      </label>
                      <textarea
                        id={`edit-bio-${u.id}`}
                        className="input"
                        rows={2}
                        maxLength={300}
                        value={edit.bio}
                        onChange={(e) => setEdit({ ...edit, bio: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="admin-edit-bottom">
                    <label className="admin-check">
                      <input
                        type="checkbox"
                        checked={edit.isAdmin}
                        disabled={isSelf}
                        onChange={(e) =>
                          setEdit({ ...edit, isAdmin: e.target.checked })
                        }
                      />
                      Admin access
                      {isSelf ? " (you can't remove your own)" : ""}
                    </label>
                    <div className="admin-form-actions">
                      <button
                        type="submit"
                        className="btn btn-acid btn-sm"
                        disabled={busy}
                      >
                        {busy ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={cancelEdit}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </form>
              ) : null}
            </div>
          );
        })}

        {filtered.length === 0 ? (
          <div className="empty">
            <h2 className="empty-title">
              {users.length === 0 ? "No accounts yet" : "No matches"}
            </h2>
            <p className="empty-sub">
              {users.length === 0
                ? "Add the first account using the button above."
                : "Try a different name, handle or email."}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
