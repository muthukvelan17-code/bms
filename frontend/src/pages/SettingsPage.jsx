import React, { useEffect, useState } from "react";
import { Send, CheckCircle2, AlertTriangle, ShieldCheck, Save, Image as ImageIcon, Trash2 } from "lucide-react";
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
  const [uploadingBackdrop, setUploadingBackdrop] = useState(false);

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

  const handleBackdropUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingBackdrop(true);
    try {
      const res = await api.uploadBackdrop(file);
      onSettingsSaved(res.settings);
      onToast("success", "Custom Doctor Doom trailer backdrop applied!");
    } catch (err) {
      onToast("error", err.message || "Failed to upload backdrop image.");
    } finally {
      setUploadingBackdrop(false);
    }
  };

  const handleBackdropReset = async () => {
    setUploadingBackdrop(true);
    try {
      const res = await api.deleteBackdrop();
      onSettingsSaved(res.settings);
      onToast("success", "Restored built-in Doomsday artwork.");
    } catch (err) {
      onToast("error", err.message || "Failed to reset backdrop.");
    } finally {
      setUploadingBackdrop(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-emerald-50 doom-text-glow">
          Notification &amp; Scheduler Settings
        </h2>
        <p className="text-sm text-emerald-200/70">
          Configure pulse scan frequency and alert channels. Credentials stay secured on the backend.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="doom-panel border-t-2 border-t-emerald-400/80 rounded-2xl p-6 space-y-6"
      >
        <div>
          <label className="block text-sm font-semibold text-emerald-100 mb-1">
            Monitoring Check Interval (Minutes)
          </label>
          <p className="text-xs text-emerald-200/65 mb-2">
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
            className="w-40 px-3.5 py-2 rounded-xl border border-emerald-500/35 bg-[#030906]/90 text-emerald-50 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        <div className="border-t border-emerald-500/20 pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#031009]/30 border border-emerald-400/30">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-emerald-100">
                  Telegram Notifications
                </span>
                {settings?.telegram_configured ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Configured in .env
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5" /> Missing .env token/chat ID
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-200/65 mt-1">
                Set <code className="px-1 rounded bg-emerald-950/90 border border-emerald-500/30 text-emerald-300">TELEGRAM_BOT_TOKEN</code> and{" "}
                <code className="px-1 rounded bg-emerald-950/90 border border-emerald-500/30 text-emerald-300">TELEGRAM_CHAT_ID</code> in{" "}
                <code className="px-1 rounded bg-emerald-950/90 border border-emerald-500/30 text-emerald-300">backend/.env</code>.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleTest("telegram")}
                disabled={testingChannel === "telegram"}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/15"
              >
                <Send className="w-3.5 h-3.5" />
                {testingChannel === "telegram" ? "Sending..." : "Test"}
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium text-emerald-100">
                <input
                  type="checkbox"
                  checked={form.telegram_enabled}
                  onChange={(e) =>
                    setForm({ ...form, telegram_enabled: e.target.checked })
                  }
                  className="rounded border-emerald-500/50 bg-[#030906] text-emerald-500 focus:ring-emerald-400"
                />
                Enabled
              </label>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#031009]/30 border border-emerald-400/30">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-emerald-100">
                  Email Notifications (SMTP)
                </span>
                {settings?.email_configured ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Configured in .env
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-200/60">
                    Optional — not configured
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-200/65 mt-1">
                Configure <code className="px-1 rounded bg-emerald-950/90 border border-emerald-500/30 text-emerald-300">SMTP_HOST</code>,{" "}
                <code className="px-1 rounded bg-emerald-950/90 border border-emerald-500/30 text-emerald-300">EMAIL_FROM</code>, and{" "}
                <code className="px-1 rounded bg-emerald-950/90 border border-emerald-500/30 text-emerald-300">EMAIL_TO</code> in{" "}
                <code className="px-1 rounded bg-emerald-950/90 border border-emerald-500/30 text-emerald-300">backend/.env</code>.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleTest("email")}
                disabled={testingChannel === "email"}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/15"
              >
                <Send className="w-3.5 h-3.5" />
                {testingChannel === "email" ? "Sending..." : "Test"}
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium text-emerald-100">
                <input
                  type="checkbox"
                  checked={form.email_enabled}
                  onChange={(e) =>
                    setForm({ ...form, email_enabled: e.target.checked })
                  }
                  className="rounded border-emerald-500/50 bg-[#030906] text-emerald-500 focus:ring-emerald-400"
                />
                Enabled
              </label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-emerald-500/20">
          <p className="inline-flex items-center gap-1.5 text-xs text-emerald-200/65">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Tokens and passwords are never exposed to the browser.
          </p>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold doom-btn-primary disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleSaveAppPassword}
        className="doom-panel border-t-2 border-t-emerald-400/80 rounded-2xl p-6 space-y-4"
      >
        <div>
          <h3 className="text-base font-semibold text-emerald-100">
            Set Gmail SMTP App Password (Write-Only)
          </h3>
          <p className="text-xs text-emerald-200/65 mt-1">
            Saves directly into <code className="px-1 rounded bg-emerald-950/90 border border-emerald-500/30 text-emerald-300">backend/.env</code> and is never shown back in the UI.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            value={smtpPassword}
            onChange={(e) => setSmtpPassword(e.target.value)}
            placeholder="Paste 16-character Gmail App Password"
            className="flex-1 px-3.5 py-2 rounded-xl border border-emerald-500/35 bg-[#030906]/90 text-emerald-50 placeholder-emerald-200/40 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <button
            type="submit"
            disabled={savingCreds}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-bold doom-btn-primary disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingCreds ? "Saving..." : "Save App Password"}
          </button>
        </div>
      </form>

      <div className="doom-panel border-t-2 border-t-emerald-400/80 rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-emerald-100 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-emerald-400" />
            Custom Doctor Doom Trailer Backdrop
          </h3>
          <p className="text-xs text-emerald-200/65 mt-1">
            Upload an exact screenshot or high-res wallpaper from the <em>Avengers: Doomsday</em> trailer (PNG, JPG, or WEBP) to display it as your main control-room background.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold doom-btn-primary cursor-pointer">
            <ImageIcon className="w-4 h-4" />
            {uploadingBackdrop ? "Applying..." : "Upload Trailer Image"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleBackdropUpload}
              disabled={uploadingBackdrop}
              className="hidden"
            />
          </label>

          {settings?.custom_backdrop_url && (
            <button
              type="button"
              onClick={handleBackdropReset}
              disabled={uploadingBackdrop}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-rose-500/40 bg-rose-950/60 text-rose-200 hover:bg-rose-900/70"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Revert to Built-in Artwork
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
