
"use client";

import { useEffect, useState } from "react";
import {
  Settings,
  Clock3,
  MapPin,
  ShieldCheck,
  QrCode,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

const initialSettings = {
  defaultOfficeStartTime: "09:00",
  defaultOfficeEndTime: "18:00",
  gracePeriodMinutes: 30,
  latestCheckIn: "11:00",
  afterCutoffHalfDay: true,
  lateArrivalApprovalRequired: true,
  officeLatitude: 26.867395,
  officeLongitude: 75.802985,
  officeRadiusMeters: 100,
  wfhRadiusMeters: 100,
  requireGpsForOffice: true,
  requireGpsForWfh: true,
  requiredWorkingMinutes: 480,
  staticQrEnabled: true,
  isCompOff: false,
};

function Section({ title, description, icon: Icon, children }) {
  return (
    <section className="rounded-[24px] border border-[#EEECE5] bg-white">
      <div className="flex items-start gap-3 border-b border-[#EEECE5] p-5 sm:p-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-[#EEF3DF]">
          <Icon size={19} className="text-[#687B45]" />
        </div>

        <div>
          <h3 className="font-semibold tracking-tight text-[#252521]">{title}</h3>
          <p className="mt-1 text-sm leading-6 text-[#85847C]">{description}</p>
        </div>
      </div>

      <div className="grid gap-x-6 gap-y-6 p-5 sm:grid-cols-2 sm:p-6">
        {children}
      </div>
    </section>
  );
}

function Field({ label, description, children }) {
  return (
    <div className="space-y-2.5">
      <label className="text-sm font-medium text-[#687B45]">
        {label}
      </label>

      {children}

      {description && (
        <p className="text-xs leading-5 text-[#96948A]">{description}</p>
      )}
    </div>
  );
}

function NumberInput({ value, onChange, min = 0, step = 1 }) {
  return (
    <input
      type="number"
      min={min}
      step={step}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-12 w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 text-sm text-[#30302A] outline-none transition placeholder:text-[#A09E94] focus:border-[#B8B3A5] focus:bg-white focus:ring-2 focus:ring-[#E8E5DC]"
    />
  );
}

function TimeInput({ value, onChange }) {
  return (
    <input
      type="time"
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-12 w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 text-sm text-[#30302A] outline-none transition placeholder:text-[#A09E94] focus:border-[#B8B3A5] focus:bg-white focus:ring-2 focus:ring-[#E8E5DC]"
    />
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[17px] border border-[#EEECE5] bg-[#FAF9F6] p-4 sm:p-5">
      <div>
        <p className="text-sm font-semibold text-[#393830]">{label}</p>
        {description && (
          <p className="mt-1 text-xs leading-5 text-[#96948A]">{description}</p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onChange(!checked)}
        role="switch"
        aria-checked={checked}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          checked ? "bg-[#252521]" : "bg-[#D8D6CE]"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
            checked ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const updateField = (field, value) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const loadSettings = async () => {
    try {
      setLoading(true);

      const response = await fetch("/api/settings/attendance-policy");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to load settings");
      }

      setSettings({
        ...initialSettings,
        ...result.settings,
      });
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const saveSettings = async () => {
    try {
      setSaving(true);
      setMessage(null);

      const response = await fetch("/api/settings/attendance-policy", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(settings),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to save settings");
      }

      setSettings({
        ...initialSettings,
        ...result.settings,
      });

      setMessage({
        type: "success",
        text: "Attendance settings saved successfully.",
      });
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message,
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <RefreshCw className="animate-spin text-gray-400" size={25} />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-[#F3F2EE] p-4 sm:p-6 lg:p-8"><div className="mx-auto max-w-[1440px] space-y-6">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#E8E5DC]"><Settings size={20} className="text-[#55544C]" /></div>
            <h1 className="text-3xl font-medium tracking-tight text-[#252521] sm:text-[40px]">
              Settings
            </h1>
          </div>

          <p className="mt-1 text-sm leading-6 text-[#85847C]">
            Manage your company's attendance policies and configurations.
          </p>
        </div>

        <button
          onClick={saveSettings}
          disabled={saving}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#252521] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <RefreshCw size={17} className="animate-spin" />
          ) : (
            <Save size={17} />
          )}

          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {/* MESSAGE */}
      {message && (
        <div
          className={`flex items-center gap-2 rounded-[16px] border p-4 text-sm ${
            message.type === "success"
              ? "border-[#DCEBE1] bg-[#E8F2EB] text-[#397653]"
              : "border-[#F1DAD6] bg-[#FBEFEC] text-[#B85C53]"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
 
          {message.text}
        </div>
      )}
 
      {/* OFFICE TIMINGS */}
      <Section
        title="Office Timings - (Default Attendance Policy)"
        description="Configure standard office working hours and attendance cutoffs and each employee can have their own timings which will override these default timings."
        icon={Clock3}
      >
        <Field label="Office Start Time">
          <TimeInput
            value={settings.defaultOfficeStartTime}
            onChange={(v) => updateField("defaultOfficeStartTime", v)}
          />
        </Field>

        <Field label="Office End Time">
          <TimeInput
            value={settings.defaultOfficeEndTime}
            onChange={(v) => updateField("defaultOfficeEndTime", v)}
          />
        </Field>

        <Field
          label="Grace Period (Minutes)"
          description="Allowed time after the employee's scheduled start."
        >
          <NumberInput
            value={settings.gracePeriodMinutes}
            onChange={(v) => updateField("gracePeriodMinutes", v)}
          />
        </Field>

        <Field
          label="Latest Check-in"
          description="Latest permitted check-in time."
        >
          <TimeInput
            value={settings.latestCheckIn}
            onChange={(v) => updateField("latestCheckIn", v)}
          />
        </Field>

        <Field
          label="Required Working Minutes"
          description="Standard required working duration."
        >
          <NumberInput
            value={settings.requiredWorkingMinutes}
            onChange={(v) => updateField("requiredWorkingMinutes", v)}
          />
        </Field>
      </Section>

      {/* LATE ARRIVAL */}
      <Section
        title="Late Arrival Policy"
        description="Configure how late arrivals are handled."
        icon={ShieldCheck}
      >
        <div className="sm:col-span-2 space-y-3">
          <Toggle
            label="Manager Approval Required"
            description="Require approval for late arrival requests."
            checked={settings.lateArrivalApprovalRequired}
            onChange={(v) =>
              updateField("lateArrivalApprovalRequired", v)
            }
          />

          <Toggle
            label="Automatic Half-day After Cutoff"
            description="Mark attendance as half-day after the employee's cutoff when late approval is not granted."
            checked={settings.afterCutoffHalfDay}
            onChange={(v) => updateField("afterCutoffHalfDay", v)}
          />
        </div>
      </Section>

      {/* GPS SETTINGS */}
      <Section
        title="Location & GPS Settings"
        description="Configure office location and attendance verification radius."
        icon={MapPin}
      >
        <Field label="Office Latitude">
          <NumberInput
            value={settings.officeLatitude}
            step="any"
            onChange={(v) => updateField("officeLatitude", v)}
          />
        </Field>

        <Field label="Office Longitude">
          <NumberInput
            value={settings.officeLongitude}
            step="any"
            onChange={(v) => updateField("officeLongitude", v)}
          />
        </Field>

        <Field
          label="Office Radius (Meters)"
          description="Maximum distance allowed from the office."
        >
          <NumberInput
            value={settings.officeRadiusMeters}
            onChange={(v) => updateField("officeRadiusMeters", v)}
          />
        </Field>

        <Field
          label="WFH Radius (Meters)"
          description="Stored WFH GPS radius setting."
        >
          <NumberInput
            value={settings.wfhRadiusMeters}
            onChange={(v) => updateField("wfhRadiusMeters", v)}
          />
        </Field>

        <div className="sm:col-span-2 space-y-3">
          <Toggle
            label="Require GPS for Office Attendance"
            checked={settings.requireGpsForOffice}
            onChange={(v) => updateField("requireGpsForOffice", v)}
          />

          <Toggle
            label="Capture GPS for WFH Attendance"
            description="Capture location during WFH check-in and checkout."
            checked={settings.requireGpsForWfh}
            onChange={(v) => updateField("requireGpsForWfh", v)}
          />
        </div>
      </Section>

      {/* QR SETTINGS */}
      <Section
        title="QR Attendance"
        description="Configure static QR code attendance."
        icon={QrCode}
      >
        <div className="sm:col-span-2">
          <Toggle
            label="Enable Static QR"
            description="Allow attendance marking through the static office QR code."
            checked={settings.staticQrEnabled}
            onChange={(v) => updateField("staticQrEnabled", v)}
          />
        </div>
      </Section>

      {/* OTHER SETTINGS */}
      <Section
        title="Other Policies"
        description="Additional attendance configuration."
        icon={Settings}
      >
        <div className="sm:col-span-2">
          <Toggle
            label="Compensatory Off"
            description="Enable or disable compensatory off functionality."
            checked={settings.isCompOff}
            onChange={(v) => updateField("isCompOff", v)}
          />
        </div>
      </Section>

      {/* BOTTOM SAVE */}
      <div className="flex justify-end border-t border-[#E5E2D9] pt-5">
        <button
          onClick={saveSettings}
          disabled={saving}
          className="flex items-center gap-2 rounded-xl bg-[#252521] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          <Save size={17} />
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
      </div>
    </div>
  );
}
