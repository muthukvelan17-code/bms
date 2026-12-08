import React, { useEffect, useState } from "react";
import { Send, CheckCircle2, AlertTriangle, ShieldCheck, Save } from "lucide-react";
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

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Notification & Scheduler Settings
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure check frequency and notification channels. Credentials stay securely on the backend.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-red-100 dark:border-slate-800 border-t-4 border-t-red-600 rounded-2xl p-6 shadow-sm space-y-6"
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
                    <CheckCircle2 className="w-3.5 h-3.5" /> Configured in .env
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Optional — not configured
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Configure <code className="px-1 rounded bg-slate-200/70 dark:bg-slate-800">SMTP_HOST</code>,{" "}
                <code className="px-1 rounded bg-slate-200/70 dark:bg-slate-800">EMAIL_FROM</code>, and{" "}
                <code className="px-1 rounded bg-slate-200/70 dark:bg-slate-800">EMAIL_TO</code> in{" "}
                <code className="px-1 rounded bg-slate-200/70 dark:bg-slate-800">backend/.env</code>.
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
                {testingChannel === "email" ? "Sending..." : "Test"}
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white shadow-sm"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleSaveAppPassword}
        className="bg-white dark:bg-slate-900 border border-red-100 dark:border-slate-800 border-t-4 border-t-red-600 rounded-2xl p-6 shadow-sm space-y-4"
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white"
          >
            <Save className="w-4 h-4" />
            {savingCreds ? "Saving..." : "Save App Password"}
          </button>
        </div>
      </form>
    </div>
  );
}
