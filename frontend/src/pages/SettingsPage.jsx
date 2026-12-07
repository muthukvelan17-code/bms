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
  Clock,
  KeyRound,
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
      // Ignore transient error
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
    <div className="space-y-6 max-w-3xl animate-fadeSlideUp">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-amber-500 via-orange-500 via-fuchsia-500 to-violet-600 bg-clip-text text-transparent">
          Notification & Scheduler Settings
        </h2>
        <p className="text-sm font-medium text-indigo-900/75 dark:text-purple-200/80">
          Configure check frequency, multi-recipient email forwarding, and channels.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="relative overflow-hidden glass-panel rounded-3xl p-6 space-y-6"
      >
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-500 via-violet-500 to-fuchsia-500" />
        <div className="pt-1">
          <label className="flex items-center gap-2 text-sm font-bold text-indigo-950 dark:text-white mb-1">
            <Clock className="w-4 h-4 text-violet-500" />
            Monitoring Check Interval (Minutes)
          </label>
          <p className="text-xs text-purple-900/75 dark:text-purple-200/75 mb-3">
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
            className="w-40 px-4 py-2 rounded-xl border border-purple-300/80 dark:border-purple-500/40 bg-white/90 dark:bg-[#190e38]/90 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>

        <div className="border-t border-purple-200/60 dark:border-purple-500/25 pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-cyan-500/15 via-blue-500/10 to-indigo-500/15 border border-cyan-300/60 dark:border-cyan-500/35">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-indigo-950 dark:text-white">
                  Telegram Notifications
                </span>
                {settings?.telegram_configured ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Configured in .env
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400/25 text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5" /> Missing .env token/chat ID
                  </span>
                )}
              </div>
              <p className="text-xs text-indigo-900/75 dark:text-purple-200/75 mt-1">
                Set <code className="px-1 rounded bg-white/70 dark:bg-purple-900/60">TELEGRAM_BOT_TOKEN</code> and{" "}
                <code className="px-1 rounded bg-white/70 dark:bg-purple-900/60">TELEGRAM_CHAT_ID</code> in{" "}
                <code className="px-1 rounded bg-white/70 dark:bg-purple-900/60">backend/.env</code>.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleTest("telegram")}
                disabled={testingChannel === "telegram"}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm hover:brightness-110 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                {testingChannel === "telegram" ? "Sending..." : "Test"}
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold text-indigo-950 dark:text-white">
                <input
                  type="checkbox"
                  checked={form.telegram_enabled}
                  onChange={(e) =>
                    setForm({ ...form, telegram_enabled: e.target.checked })
                  }
                  className="rounded border-cyan-400 text-blue-600 focus:ring-cyan-500"
                />
                Enabled
              </label>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-green-500/15 border border-emerald-300/60 dark:border-emerald-500/35">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-indigo-950 dark:text-white">
                  Email Notifications (SMTP)
                </span>
                {settings?.email_configured ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready ({settings?.email_recipient_count || 0} active recipient{settings?.email_recipient_count === 1 ? "" : "s"})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400/25 text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5" /> Configure SMTP & at least 1 recipient
                  </span>
                )}
              </div>
              <p className="text-xs text-indigo-900/75 dark:text-purple-200/75 mt-1">
                Test sends a verification message to all active forwarding email addresses below.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleTest("email")}
                disabled={testingChannel === "email"}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm hover:brightness-110 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                {testingChannel === "email" ? "Sending..." : "Test All"}
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold text-indigo-950 dark:text-white">
                <input
                  type="checkbox"
                  checked={form.email_enabled}
                  onChange={(e) =>
                    setForm({ ...form, email_enabled: e.target.checked })
                  }
                  className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                />
                Enabled
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-purple-200/60 dark:border-purple-500/25">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-purple-900/75 dark:text-purple-200/75">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Tokens and passwords stay encrypted on the backend.
          </p>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold bg-gradient-to-r from-violet-600 via-purple-600 to-blue-600 hover:brightness-110 disabled:opacity-60 text-white shadow-lg shadow-violet-500/25 transition-all"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>

      <div className="relative overflow-hidden glass-panel rounded-3xl p-6 space-y-5">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-emerald-400 via-cyan-500 to-blue-500" />
        <div className="pt-1">
          <h3 className="text-base font-bold text-indigo-950 dark:text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-emerald-500" />
            Email Forwarding Recipients
          </h3>
          <p className="text-xs text-purple-900/75 dark:text-purple-200/75 mt-1">
            Add one or more email addresses. Whenever a booking opens, all active recipients receive the alert automatically.
          </p>
        </div>

        <form onSubmit={handleAddRecipient} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Add recipient email (e.g. friend@gmail.com)"
            className="flex-1 px-3.5 py-2 rounded-xl border border-purple-300/80 dark:border-purple-500/40 bg-white/90 dark:bg-[#190e38]/90 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Label (optional, e.g. Friend)"
            className="sm:w-44 px-3.5 py-2 rounded-xl border border-purple-300/80 dark:border-purple-500/40 bg-white/90 dark:bg-[#190e38]/90 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={addingRecipient}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:brightness-110 disabled:opacity-60 text-white shadow-md shadow-emerald-500/25 transition-all"
          >
            <Plus className="w-4 h-4" />
            {addingRecipient ? "Adding..." : "Add Email"}
          </button>
        </form>

        <div className="divide-y divide-purple-200/60 dark:divide-purple-500/25 border border-purple-200/70 dark:border-purple-500/30 rounded-2xl overflow-hidden">
          {!recipients.length ? (
            <div className="p-5 text-xs font-medium text-purple-800/75 dark:text-purple-200/75 text-center">
              No recipients in list yet. Add an email address above.
            </div>
          ) : (
            recipients.map((rec) => {
              const isEditing = editingId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/60 dark:bg-[#190e38]/60"
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-col sm:flex-row gap-2">
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-purple-300 dark:border-purple-500/40 bg-white dark:bg-[#140b2d] text-sm"
                      />
                      <input
                        type="text"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        placeholder="Label"
                        className="sm:w-36 px-3 py-1.5 rounded-lg border border-purple-300 dark:border-purple-500/40 bg-white dark:bg-[#140b2d] text-sm"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={rec.is_active}
                        onChange={() => handleToggleRecipient(rec)}
                        title={rec.is_active ? "Active (receiving alerts)" : "Paused"}
                        className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-bold truncate ${
                            rec.is_active
                              ? "text-indigo-950 dark:text-white"
                              : "text-purple-400 line-through"
                          }`}
                        >
                          {rec.email}
                        </p>
                        {rec.label && (
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-gradient-to-r from-purple-500/20 to-blue-500/20 text-purple-800 dark:text-purple-200">
                            {rec.label}
                          </span>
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
                          className="p-2 rounded-xl bg-emerald-500/20 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-colors"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-2 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-200 hover:bg-purple-500 hover:text-white transition-colors"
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
                          className="p-2 rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition-colors"
                          title="Edit email"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecipient(rec)}
                          className="p-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 hover:bg-gradient-to-r hover:from-rose-500 hover:to-orange-500 hover:text-white transition-colors"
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
        className="relative overflow-hidden glass-panel rounded-3xl p-6 space-y-4"
      >
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-yellow-400 via-amber-500 to-orange-500" />
        <div className="pt-1">
          <h3 className="text-base font-bold text-indigo-950 dark:text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-500" />
            Set Gmail SMTP App Password (Write-Only)
          </h3>
          <p className="text-xs text-purple-900/75 dark:text-purple-200/75 mt-1">
            Saves directly into <code className="px-1 rounded bg-purple-100 dark:bg-purple-900/60">backend/.env</code> and is never shown back in the UI.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            value={smtpPassword}
            onChange={(e) => setSmtpPassword(e.target.value)}
            placeholder="Paste 16-character Gmail App Password"
            className="flex-1 px-3.5 py-2 rounded-xl border border-amber-300/80 dark:border-amber-500/40 bg-white/90 dark:bg-[#190e38]/90 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="submit"
            disabled={savingCreds}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-sm font-bold bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 disabled:opacity-60 text-white shadow-md shadow-orange-500/25 transition-all"
          >
            <Save className="w-4 h-4" />
            {savingCreds ? "Saving..." : "Save App Password"}
          </button>
        </div>
      </form>
    </div>
  );
}
