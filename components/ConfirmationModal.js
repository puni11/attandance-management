"use client";

import { useEffect, useRef } from "react";

export default function ConfirmModal({ open, title, message, warning, confirmLabel, onConfirm, onCancel }) {
  const ref = useRef(null);

  // showModal() gives focus trapping, Escape to close and a backdrop
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[28px] bg-white p-0 backdrop:bg-black/40"
    >
      <div className="p-6">
        <h2 id="confirm-title" className="text-xl font-medium text-[#1C1C1E]">{title}</h2>
        <p id="confirm-message" className="mt-2 text-sm leading-6 text-[#6f6f68]">{message}</p>
        {warning && (
          <p className="mt-3 rounded-2xl bg-[#FAE7DB] p-3 text-sm text-[#8A4B2A]">{warning}</p>
        )}
        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="h-12 rounded-full bg-[#F3F2EE] text-sm font-medium text-[#1C1C1E] hover:bg-[#EDEBE5] focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 rounded-full bg-[#1C1C1E] text-sm font-medium text-white focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 focus-visible:ring-offset-2"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}