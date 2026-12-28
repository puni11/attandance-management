"use client";

import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  CalendarCheck,
  Clock3,
  Loader2,
  Megaphone,
  X,
} from "lucide-react";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const BENEFITS = [
  { icon: Clock3, label: "Attendance", tone: "bg-[#F8EEDB] text-[#9A7534]" },
  { icon: CalendarCheck, label: "Leave", tone: "bg-[#E5F0E7] text-[#477451]" },
  { icon: Megaphone, label: "Company", tone: "bg-[#E9E2F5] text-[#6A568F]" },
];

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export default function PushNotificationManager() {
  const [showPopup, setShowPopup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const dialogRef = useRef(null);

  useEffect(() => {
    async function checkNotificationStatus() {
      try {
        if (
          !("serviceWorker" in navigator) ||
          !("PushManager" in window) ||
          !("Notification" in window)
        ) {
          return;
        }

        if (Notification.permission === "denied") return;

        if (Notification.permission === "default") {
          setShowPopup(true);
          return;
        }

        const registration = await navigator.serviceWorker.register("/sw.js");
        const subscription = await registration.pushManager.getSubscription();

        setShowPopup(!subscription);
      } catch (error) {
        console.error("Push notification check failed:", error);
        setShowPopup(true);
      }
    }

    checkNotificationStatus();
  }, []);

  // Native modal: focus trapping and Escape to close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (showPopup && dialog && !dialog.open) dialog.showModal();
  }, [showPopup]);

  async function enableNotifications() {
    try {
      setLoading(true);
      setMessage("");

      if (!VAPID_PUBLIC_KEY) {
        throw new Error("VAPID public key is missing.");
      }

      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        setShowPopup(false);
        return;
      }

      // Register first: `ready` never resolves without a registration
      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });
      }

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save subscription.");
      }

      setShowPopup(false);
    } catch (error) {
      console.error("Push notification error:", error);
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  if (!showPopup) return null;

  return (
    <dialog
      ref={dialogRef}
      onClose={() => setShowPopup(false)}
      aria-labelledby="push-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[28px] bg-[#FAF9F6] p-0 backdrop:bg-[#1C1C1E]/50 backdrop:backdrop-blur-sm"
    >
      {/* Sage header */}
      <div className="relative bg-[linear-gradient(160deg,#EBF1DD_0%,#DDE8C9_100%)] px-6 pb-6 pt-7">
        <button
          type="button"
          onClick={() => setShowPopup(false)}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/70 text-[#55554D] transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40"
        >
          <X size={16} />
        </button>

       
        <div className="flex items-center gap-2">
             <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1C1C1E] text-white">
          <BellRing size={24} />
        </span>
        <div>
        <h2 id="push-title" className=" text-3xl font-light tracking-tight text-[#1C1C1E]">
          Turn on notifications
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#55554F]">
          Get HRMS updates as they happen.
        </p>
        </div>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <ul className="flex gap-3">
          {BENEFITS.map(({ icon: Icon, label, tone }) => (
            <li key={label} className="flex items-center gap-3 border border-gray-300 text-gray-600 px-2 rounded-full py-0.5 text-sm font-medium">
              {label}
            </li>
          ))}
        </ul>

        {message && (
          <p role="alert" className="mt-4 rounded-2xl bg-[#FBEEEA] px-4 py-3 text-sm text-[#A45143]">
            {message}
          </p>
        )}

        <button
          type="button"
          onClick={enableNotifications}
          disabled={loading}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1C1C1E] text-sm font-medium text-white transition-transform hover:scale-[1.01] focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {loading ? <Loader2 size={17} className="animate-spin" /> : <BellRing size={17} />}
          {loading ? "Turning on..." : "Turn on notifications"}
        </button>

        <button
          type="button"
          onClick={() => setShowPopup(false)}
          className="mt-2 h-11 w-full rounded-full text-sm font-medium text-[#68675F] transition-colors hover:bg-[#EFEEE8] focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40"
        >
          Maybe later
        </button>
      </div>
    </dialog>
  );
}