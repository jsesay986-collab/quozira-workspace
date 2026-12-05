"use client";

import { useState } from "react";
import { MessageCircle, X, Send, Bot } from "lucide-react";

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Floating chat button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open Quozira AI chat"
        className="fixed bottom-6 right-6 z-50 flex h-16 w-16 items-center justify-center rounded-full bg-slate-950 text-white shadow-xl transition hover:scale-105"
      >
        {isOpen ? <X size={26} /> : <MessageCircle size={26} />}
      </button>

      {/* Chat window */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 flex h-[520px] w-[calc(100vw-3rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center gap-3 bg-slate-950 p-5 text-white">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
              <Bot size={25} />
            </div>
            <div>
              <h3 className="font-semibold">Quozira AI</h3>
              <p className="text-xs text-slate-300">Virtual Customer Assistant</p>
            </div>
          </div>

          {/* Conversation */}
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto bg-slate-50 p-5">
            <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-4 text-sm text-slate-700 shadow-sm">
              <p className="mb-2 font-semibold text-slate-950">
                Welcome to Quozira!
              </p>
              Hello! I&apos;m your virtual assistant. How can I help you today?
            </div>

            <div className="mt-auto text-center text-xs text-slate-400">
              Quozira AI customer experience platform
            </div>
          </div>

          {/* Message input - backend comes later */}
          <div className="border-t border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
              <input
                disabled
                placeholder="AI messaging coming soon..."
                className="min-w-0 flex-1 bg-transparent text-sm outline-none disabled:cursor-not-allowed"
              />
              <Send size={19} className="text-slate-400" />
            </div>
            <p className="mt-2 text-center text-[10px] text-slate-400">
              Powered by Quozira
            </p>
          </div>
        </div>
      )}
    </>
  );
}