"use client";

import { cloneElement, useCallback, useEffect, useState } from "react";
import { Camera, ImagePlus, RefreshCw, UserRound } from "lucide-react";

const emptyContact = { name: "", phone: "", relationship: "" };
const initialProfile = {
  name: "", email: "", phone: "", personalEmail: "", dateOfBirth: "",
  gender: "", address: "", bio: "", avatarUrl: "", coverImageUrl: "",  teamsChatUrl: "",
  emergencyContact: emptyContact,
};

const normalize = (data, base = initialProfile) => ({
  ...base,
  ...data,
  // <input type="date"> only accepts YYYY-MM-DD
  dateOfBirth: (data.dateOfBirth ?? base.dateOfBirth ?? "").slice(0, 10),
  emergencyContact: { ...base.emergencyContact, ...(data.emergencyContact || {}) },
});

const toPayload = (p) => ({
  name: p.name,
  phone: p.phone,
  personalEmail: p.personalEmail,
  dateOfBirth: p.dateOfBirth || null,
  gender: p.gender,
  address: p.address,
  bio: p.bio,
  teamsChatUrl: p.teamsChatUrl,
  avatarUrl: p.avatarUrl || null,
  coverImageUrl: p.coverImageUrl || null,
  emergencyContact: p.emergencyContact,
});

const control =
  "min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-[#181B25] outline-none placeholder:text-[#A3A7B0]";

function Field({ label, locked, children }) {
  const lock = locked && {
    ...(children.type === "select" ? { disabled: true } : { readOnly: true }),
    className: `${children.props.className} cursor-not-allowed text-[#6B6F79]`,
  };
  return (
    <label className={`flex flex-col overflow-hidden rounded-xl border border-[#E6E7EB] focus-within:border-[#181B25] sm:flex-row ${locked ? "bg-[#F6F7F8]" : "bg-white"}`}>
      <span className="shrink-0 border-b border-[#E6E7EB] px-3 py-2.5 text-sm text-[#8B8F99] sm:w-32 sm:border-b-0 sm:border-r">{label}</span>
      {lock ? cloneElement(children, lock) : children}
    </label>
  );
}

function Row({ title, note, children }) {
  return (
    <section className="grid gap-4 border-t border-[#EEEFF2] py-7 md:grid-cols-[180px_1fr] md:gap-8">
      <div>
        <h2 className="text-[15px] font-medium text-[#181B25]">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-[#8B8F99]">{note}</p>
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </section>
  );
}

export default function ProfilePage() {
  const [profile, setProfile] = useState(initialProfile);
  const [saved, setSaved] = useState(initialProfile);
  const [status, setStatus] = useState("loading"); // loading | ready | failed
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState("");
  const [message, setMessage] = useState(null);

  const dirty = JSON.stringify(toPayload(profile)) !== JSON.stringify(toPayload(saved));
  const fail = (text) => setMessage({ type: "error", text });

  const set = (field) => (e) => {
    const { value } = e.target;
    setProfile((p) => ({ ...p, [field]: value }));
  };
  const setContact = (field) => (e) => {
    const { value } = e.target;
    setProfile((p) => ({ ...p, emergencyContact: { ...p.emergencyContact, [field]: value } }));
  };

  const load = useCallback(async () => {
    setStatus("loading");
    setMessage(null);
    try {
      const response = await fetch("/api/profile", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to load profile.");
      const data = normalize(result.profile || result.user || result);
      setProfile(data);
      setSaved(data);
      setStatus("ready");
    } catch (error) {
      setMessage({ type: "error", text: error.message });
      setStatus("failed");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const upload = async (event, type) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Choose a JPG, PNG or WebP image.");
      if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image under 5 MB.");

      setUploading(type);
      setMessage(null);
      const body = new FormData();
      body.append("file", file);
      body.append("type", type);
      const response = await fetch("/api/upload", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Image upload failed.");
      const url = result.image?.url;
      if (!url) throw new Error("Upload succeeded but no image URL was returned.");
      const key = type === "avatar" ? "avatarUrl" : "coverImageUrl";
      setProfile((p) => ({ ...p, [key]: url }));
    } catch (error) {
      fail(error.message);
    } finally {
      setUploading("");
      input.value = "";
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (!dirty || uploading) return;
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(profile)),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to save profile.");
      const next = normalize(result.profile || result.user || {}, profile);
      setProfile(next);
      setSaved(next);
      setMessage({ type: "success", text: "Changes saved." });
    } catch (error) {
      fail(error.message);
    } finally {
      setSaving(false);
    }
  };

  if (status !== "ready") {
    return (
      <div role="status" className="flex min-h-[400px] flex-col items-center justify-center gap-4 text-sm">
        {status === "loading" ? (
          <RefreshCw className="animate-spin text-[#181B25]" aria-label="Loading profile" />
        ) : (
          <>
            <p className="text-[#A3443A]">{message?.text}</p>
            <button onClick={load} className="rounded-lg bg-[#22251C] px-4 py-2 font-semibold text-white">Try again</button>
          </>
        )}
      </div>
    );
  }

  const c = profile.emergencyContact;
  const stats = [
    ["Employee code", profile.employeeCode],
    ["Role", profile.role],
    ["Phone", saved.phone],
  ];
  const busy = saving || !!uploading;

  const picker = (type, label, Icon, className) => (
    <label className={`absolute flex cursor-pointer items-center gap-2 text-xs font-medium focus-within:ring-2 focus-within:ring-[#181B25] ${className}`}>
      {uploading === type ? <RefreshCw size={14} className="animate-spin" /> : <Icon size={14} />}
      <span className={type === "avatar" ? "sr-only" : ""}>{label}</span>
      <input type="file" className="sr-only" disabled={busy}
        accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e, type)} />
    </label>
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#C9DCE0] to-[#E9EEF0] p-3 sm:p-8">
      <form onSubmit={save} className="mx-auto max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-xl shadow-[#1B3A44]/10">
        <div className="relative h-40 overflow-hidden rounded-b-[24px] bg-gradient-to-br from-[#A9CBD1] to-[#E3EEEC]">
          {profile.coverImageUrl && <img src={profile.coverImageUrl} alt="" className="h-full w-full object-cover" />}
          {picker("cover", "Change cover", ImagePlus, "right-4 top-4 rounded-lg bg-white/90 px-3 py-2 text-[#181B25]")}
        </div>

        <div className="px-5 pb-6 sm:px-8">
          <div className="relative -mt-12 h-24 w-24">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#EEF0F3]">
              {profile.avatarUrl
                ? <img src={profile.avatarUrl} alt="Your profile photo" className="h-full w-full object-cover" />
                : <UserRound size={38} className="text-[#8B8F99]" />}
            </div>
            {picker("avatar", "Change photo", Camera, "bottom-0 right-0 rounded-full border border-[#E6E7EB] bg-white p-2 text-[#181B25]")}
          </div>

          <h1 className="mt-3 break-words text-2xl font-semibold tracking-tight text-[#181B25]">{profile.name || "Your name"}</h1>
          <p className="break-all text-sm text-[#8B8F99]">{profile.email}</p>

          <dl className="my-6 grid grid-cols-3 divide-x divide-[#EEEFF2]">
            {stats.map(([label, value]) => (
              <div key={label} className="min-w-0 px-3 first:pl-0 sm:px-5">
                <dt className="text-xs text-[#8B8F99]">{label}</dt>
                <dd className="mt-1 break-words text-sm font-medium capitalize text-[#181B25]">{value || "—"}</dd>
              </div>
            ))}
          </dl>

          <fieldset disabled={saving} className="min-w-0">
            <Row title="Public profile" note="This will be displayed on your profile.">
              <Field locked={!!saved.name} label="Full name">
                <input className={control} value={profile.name || ""} onChange={set("name")} maxLength={100} />
              </Field>
              <Field locked={!!saved.bio} label="About">
                <textarea rows={3} className={control} value={profile.bio || ""} onChange={set("bio")} maxLength={1000} />
              </Field>
            </Row>

            <Row title="Personal details" note="Used by HR to reach you.">
              <Field locked={!!saved.phone} label="Phone">
                <input type="tel" className={control} value={profile.phone || ""} onChange={set("phone")} maxLength={20} />
              </Field>
              <Field locked={!!saved.personalEmail} label="Personal email">
                <input type="email" className={control} value={profile.personalEmail || ""} onChange={set("personalEmail")} maxLength={254} />
              </Field>
              <Field label="Microsoft Teams Chat">
  <input
    type="url"
    className={control}
    value={profile.teamsChatUrl || ""}
    onChange={set("teamsChatUrl")}
    placeholder="https://teams.microsoft.com/..."
    maxLength={1000}
  />
</Field>
              <Field locked={!!saved.dateOfBirth} label="Date of birth">
                <input type="date" className={control} value={profile.dateOfBirth || ""} onChange={set("dateOfBirth")} />
              </Field>
              <Field locked={!!saved.gender} label="Gender">
                <select className={control} value={profile.gender || ""} onChange={set("gender")}>
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
              </Field>
              <Field locked={!!saved.address} label="Address">
                <textarea rows={2} className={control} value={profile.address || ""} onChange={set("address")} maxLength={500} />
              </Field>
            </Row>

            <Row title="Emergency contact" note="Who we should call in an emergency.">
              <Field locked={!!saved.emergencyContact.name} label="Name">
                <input className={control} value={c.name || ""} onChange={setContact("name")} maxLength={100} />
              </Field>
              <Field locked={!!saved.emergencyContact.phone} label="Phone">
                <input type="tel" className={control} value={c.phone || ""} onChange={setContact("phone")} maxLength={20} />
              </Field>
              <Field locked={!!saved.emergencyContact.relationship} label="Relationship">
                <input className={control} value={c.relationship || ""} onChange={setContact("relationship")} maxLength={50} />
              </Field>
            </Row>
          </fieldset>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#EEEFF2] pt-6">
            <p role="status" className={`mr-auto text-sm ${message?.type === "error" ? "text-[#B42318]" : "text-[#8B8F99]"}`}>
              {uploading ? "Uploading image…" : message?.type === "error" ? message.text : dirty ? "Unsaved changes" : message?.text}
            </p>
            <button type="button" disabled={!dirty || busy} onClick={() => { setProfile(saved); setMessage(null); }}
              className="rounded-xl border border-[#E6E7EB] px-5 py-2.5 text-sm font-medium text-[#181B25] disabled:opacity-40">Cancel</button>
            <button type="submit" disabled={!dirty || busy}
              className="rounded-xl bg-[#11131A] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40">
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}