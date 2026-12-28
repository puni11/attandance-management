
"use client";

import { useState } from "react";

export default function TestPushButton() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function sendTest() {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch("/api/push/test", {
        method: "POST",
      });

      const result = await response.json();

      setMessage(result.message || "Something went wrong.");
    } catch (error) {
      setMessage("Unable to send notification.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-4">
      <button
        type="button"
        onClick={sendTest}
        disabled={loading}
        className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
      >
        {loading ? "Sending..." : "Send Test Notification"}
      </button>

      {message && (
        <p className="mt-3 text-sm text-gray-600">{message}</p>
      )}
    </div>
  );
}
