import React, { useCallback, useEffect, useState } from "react";
import {
  Send,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Save,
  Plus,
  Pencil,
  Trash2,
  Mail,
  Check,
  X,
} from "lucide-react";
import { api } from "../api/client";

export default function SettingsPage({ settings, onSettingsSaved, onToast }) {
  const [form, setForm] = useState({
    telegram_enabled: true,
    email_enabled: false,
    check_interval: 5,
  });
  const [saving, setSaving] = useState(false);
  const [testingChannel, setTestingChannel] = useState(null);
  const [smtpPassword, setSmtpPassword] = useState("");
  const [savingCreds, setSavingCreds] = useState(false);

  // Email forwarding recipients state
  const [recipients, setRecipients] = useState([]);
  const [newEmail, setNewEmail] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [addingRecipient, setAddingRecipient] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editEmail, setEditEmail] = useState("");
  const [editLabel, setEditLabel] = useState("");

  const loadRecipients = useCallback(async () => {
    try {
      const res = await api.getEmailRecipients();
      setRecipients(res.recipients || []);
    } catch {
      // Ignore transient error; toast is handled by parent if needed
    }
  }, []);

  useEffect(() => {
    loadRecipients();
  }, [loadRecipients]);

  useEffect(() => {
    if (settings) {
      setForm({
        telegram_enabled: Boolean(settings.telegram_enabled),
        email_enabled: Boolean(settings.email_enabled),
        check_interval: Number(settings.check_interval || 5),
      });
    }
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateSettings(form);
      onSettingsSaved(res.settings);
      onToast("success", "Monitoring and notification settings saved.");
    } catch (err) {
      onToast("error", err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (channel) => {
    setTestingChannel(channel);
    try {
      const res = await api.testNotification(channel);
      onToast("success", res.detail || `Test ${channel} notification sent!`);
    } catch (err) {
      onToast("error", err.message || `Test ${channel} notification failed.`);
    } finally {
      setTestingChannel(null);
    }
  };

  const handleSaveAppPassword = async (e) => {
    e.preventDefault();
    if (!smtpPassword.trim()) {
      onToast("error", "Please enter your 16-character Gmail App Password.");
      return;
    }
    setSavingCreds(true);
    try {
      const res = await api.saveEmailCredentials({ smtp_password: smtpPassword });
      setSmtpPassword("");
      onSettingsSaved(res.settings);
      onToast("success", "SMTP App Password saved securely to backend/.env.");
    } catch (err) {
      onToast("error", err.message || "Failed to save App Password.");
    } finally {
      setSavingCreds(false);
    }
  };

  const handleAddRecipient = async (e) => {
    e.preventDefault();
    if (!newEmail.trim()) {
      onToast("error", "Please enter an email address.");
      return;
    }
    setAddingRecipient(true);
    try {
      await api.addEmailRecipient({
        email: newEmail.trim(),
        label: newLabel.trim(),
        is_active: true,
      });
      setNewEmail("");
      setNewLabel("");
      await loadRecipients();
      const updated = await api.getSettings();
      onSettingsSaved(updated.settings);
      onToast("success", "Email recipient added.");
    } catch (err) {
      onToast("error", err.message || "Failed to add email recipient.");
    } finally {
      setAddingRecipient(false);
    }
  };

  const handleToggleRecipient = async (rec) => {
    try {
      await api.updateEmailRecipient(rec.id, { is_active: !rec.is_active });
      await loadRecipients();
      const updated = await api.getSettings();
      onSettingsSaved(updated.settings);
    } catch (err) {
      onToast("error", err.message || "Failed to update recipient.");
    }
  };

  const handleSaveEditRecipient = async (id) => {
    try {
      await api.updateEmailRecipient(id, {
        email: editEmail.trim(),
        label: editLabel.trim(),
      });
      setEditingId(null);
      await loadRecipients();
      const updated = await api.getSettings();
      onSettingsSaved(updated.settings);
      onToast("success", "Email recipient updated.");
    } catch (err) {
      onToast("error", err.message || "Failed to update email recipient.");
    }
  };

  const handleDeleteRecipient = async (rec) => {
    if (!window.confirm(`Remove "${rec.email}" from forwarding list?`)) return;
    try {
      await api.deleteEmailRecipient(rec.id);
      await loadRecipients();
      const updated = await api.getSettings();
      onSettingsSaved(updated.settings);
      onToast("success", `Removed ${rec.email}.`);
    } catch (err) {
      onToast("error", err.message || "Failed to delete email recipient.");
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Notification & Scheduler Settings
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure check frequency, multiple forwarding emails, and notification channels.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6"
      >
        <div>
          <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Monitoring Check Interval (Minutes)
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
            Recommended: 5 minutes or higher to check target pages responsibly without excessive load.
          </p>
          <input
            type="number"
            min={1}
            max={1440}
            value={form.check_interval}
            onChange={(e) =>
              setForm({ ...form, check_interval: Number(e.target.value) })
            }
            className="w-40 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-slate-900 dark:text-white">
                  Telegram Notifications
                </span>
                {settings?.telegram_configured ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Configured in .env
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5" /> Missing .env token/chat ID
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Set <code className="px-1 rounded bg-slate-200/70 dark:bg-slate-800">TELEGRAM_BOT_TOKEN</code> and{" "}
                <code className="px-1 rounded bg-slate-200/70 dark:bg-slate-800">TELEGRAM_CHAT_ID</code> in{" "}
                <code className="px-1 rounded bg-slate-200/70 dark:bg-slate-800">backend/.env</code>.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleTest("telegram")}
                disabled={testingChannel === "telegram"}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
              >
                <Send className="w-3.5 h-3.5" />
                {testingChannel === "telegram" ? "Sending..." : "Test"}
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.telegram_enabled}
                  onChange={(e) =>
                    setForm({ ...form, telegram_enabled: e.target.checked })
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Enabled
              </label>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-slate-900 dark:text-white">
                  Email Notifications (SMTP)
                </span>
                {settings?.email_configured ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready ({settings?.email_recipient_count || 0} active recipient{settings?.email_recipient_count === 1 ? "" : "s"})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5" /> Configure SMTP & at least 1 recipient
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Test sends a verification message to all active forwarding email addresses below.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleTest("email")}
                disabled={testingChannel === "email"}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
              >
                <Send className="w-3.5 h-3.5" />
                {testingChannel === "email" ? "Sending..." : "Test All"}
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.email_enabled}
                  onChange={(e) =>
                    setForm({ ...form, email_enabled: e.target.checked })
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Enabled
              </label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Tokens and passwords are never exposed to the browser.
          </p>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-sm"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-indigo-500" />
            Email Forwarding Recipients
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add one or more email addresses. Whenever a booking opens, all active recipients receive the alert automatically.
          </p>
        </div>

        <form onSubmit={handleAddRecipient} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Add recipient email (e.g. friend@gmail.com)"
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Label (optional, e.g. Friend)"
            className="sm:w-44 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={addingRecipient}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white"
          >
            <Plus className="w-4 h-4" />
            {addingRecipient ? "Adding..." : "Add Email"}
          </button>
        </form>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {!recipients.length ? (
            <div className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
              No recipients in list yet. Add an email address above.
            </div>
          ) : (
            recipients.map((rec) => {
              const isEditing = editingId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/30"
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-col sm:flex-row gap-2">
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                      />
                      <input
                        type="text"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        placeholder="Label"
                        className="sm:w-36 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={rec.is_active}
                        onChange={() => handleToggleRecipient(rec)}
                        title={rec.is_active ? "Active (receiving alerts)" : "Paused"}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium truncate ${
                            rec.is_active
                              ? "text-slate-900 dark:text-white"
                              : "text-slate-400 line-through"
                          }`}
                        >
                          {rec.email}
                        </p>
                        {rec.label && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {rec.label}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSaveEditRecipient(rec.id)}
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(rec.id);
                            setEditEmail(rec.email);
                            setEditLabel(rec.label || "");
                          }}
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Edit email"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecipient(rec)}
                          className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Remove email"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <form
        onSubmit={handleSaveAppPassword}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4"
      >
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Set Gmail SMTP App Password (Write-Only)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Saves directly into <code className="px-1 rounded bg-slate-200/70 dark:bg-slate-800">backend/.env</code> and is never shown back in the UI.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            value={smtpPassword}
            onChange={(e) => setSmtpPassword(e.target.value)}
            placeholder="Paste 16-character Gmail App Password"
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={savingCreds}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white"
          >
            <Save className="w-4 h-4" />
            {savingCreds ? "Saving..." : "Save App Password"}
          </button>
        </div>
      </form>
    </div>
  );
}
