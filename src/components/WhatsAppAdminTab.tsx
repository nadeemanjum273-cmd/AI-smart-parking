"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BellPlus,
  Bot,
  CheckCheck,
  CheckCircle2,
  MailOpen,
  Send,
  UserCheck,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  useParkingDemo,
  type WhatsappGateActionResult,
} from "@/context/ParkingDemoContext";
import { formatLocalTime } from "@/lib/demoStorage";
import type { WhatsAppMessageRecord } from "@/types/parking";

type InboxFilter = "All" | "Unread" | "Read" | "Gate Alerts" | "Billing Bot";

interface WhatsAppAdminTabProps {
  onGateDecision?: (decision: WhatsappGateActionResult | null) => void;
}

function getContactMeta(senderName: string, direction: "incoming" | "outgoing") {
  const lower = senderName.toLowerCase();
  if (direction === "outgoing" || lower.includes("admin")) {
    return {
      role: "Admin",
      phone: "+92 300 4521890",
      initials: "AD",
      bgClass: "bg-sky-600 text-white",
      badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/30",
      isBot: false,
    };
  }
  if (lower.includes("bot") || lower.includes("security") || lower.includes("anpr")) {
    return {
      role: "Official Bot",
      phone: "+92 300 0000101",
      initials: "AI",
      bgClass: "bg-emerald-600 text-white",
      badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
      isBot: true,
    };
  }
  const cleanName = senderName.split("(")[0].trim();
  const parts = cleanName.split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : cleanName.slice(0, 2).toUpperCase();
  return {
    role: "Customer",
    phone: "030176xxxxx",
    initials: initials || "CU",
    bgClass: "bg-indigo-600 text-white",
    badgeClass: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
    isBot: false,
  };
}

function getThreadId(msg: WhatsAppMessageRecord): string {
  if (msg.threadId) return msg.threadId;
  const lower = msg.senderName.toLowerCase();
  if (
    msg.direction === "outgoing" ||
    lower.includes("bot") ||
    lower.includes("security") ||
    lower.includes("anpr")
  ) {
    return "bot";
  }
  if (lower.includes("admin")) {
    return "admin";
  }
  return msg.senderName.split("(")[0].trim();
}

export function WhatsAppAdminTab({ onGateDecision }: WhatsAppAdminTabProps) {
  const {
    whatsappMessages,
    unreadWhatsappCount,
    markMessageRead,
    toggleMessageReadStatus,
    markAllMessagesRead,
    sendAdminWhatsappReply,
    triggerDemoWhatsappAlert,
    handleWhatsappGateAction,
  } = useParkingDemo();

  const [filter, setFilter] = useState<InboxFilter>("All");
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState("");

  const readCount = whatsappMessages.length - unreadWhatsappCount;

  const sortedMessages = useMemo(
    () =>
      [...whatsappMessages].sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      ),
    [whatsappMessages]
  );

  // Deduplicate into 1 unique WhatsApp chat row per contact (threadId)
  const contactThreads = useMemo(() => {
    const map = new Map<
      string,
      {
        threadId: string;
        latestMessage: WhatsAppMessageRecord;
        displayMessage: WhatsAppMessageRecord;
        unreadCount: number;
        channels: Set<string>;
        messages: WhatsAppMessageRecord[];
      }
    >();

    for (const msg of sortedMessages) {
      const tid = getThreadId(msg);
      const existing = map.get(tid);
      if (!existing) {
        map.set(tid, {
          threadId: tid,
          latestMessage: msg,
          displayMessage: msg,
          unreadCount: msg.isRead ? 0 : 1,
          channels: new Set([msg.channel]),
          messages: [msg],
        });
      } else {
        existing.messages.push(msg);
        existing.channels.add(msg.channel);
        if (!msg.isRead) existing.unreadCount += 1;
        if (
          existing.displayMessage.direction === "outgoing" &&
          msg.direction === "incoming"
        ) {
          existing.displayMessage = msg;
        }
      }
    }

    return Array.from(map.values());
  }, [sortedMessages]);

  const filteredThreads = useMemo(() => {
    switch (filter) {
      case "Unread":
        return contactThreads.filter((t) => t.unreadCount > 0);
      case "Read":
        return contactThreads.filter((t) => t.unreadCount === 0);
      case "Gate Alerts":
        return contactThreads.filter((t) => t.channels.has("Gate Alerts"));
      case "Billing Bot":
        return contactThreads.filter((t) => t.channels.has("Billing Bot"));
      default:
        return contactThreads;
    }
  }, [contactThreads, filter]);

  const activeThread = useMemo(() => {
    if (selectedThreadId) {
      const found = contactThreads.find((t) => t.threadId === selectedThreadId);
      if (found) return found;
    }
    return filteredThreads[0] ?? contactThreads[0] ?? null;
  }, [selectedThreadId, filteredThreads, contactThreads]);

  const activeThreadId = activeThread?.threadId ?? "bot";
  const activeMessage = activeThread?.displayMessage ?? null;

  const chatStream = useMemo(
    () => (activeThread ? activeThread.messages.slice(0, 20).reverse() : []),
    [activeThread]
  );

  const chatScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatStream.length, activeThreadId]);

  const handleSelectThread = (thread: (typeof contactThreads)[number]) => {
    setSelectedThreadId(thread.threadId);
    for (const m of thread.messages) {
      if (!m.isRead) {
        markMessageRead(m.id);
      }
    }
  };

  const handleSelectInboxItem = (msg: WhatsAppMessageRecord) => {
    setSelectedThreadId(getThreadId(msg));
    if (!msg.isRead) {
      markMessageRead(msg.id);
    }
  };

  const handleSendCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyInput.trim()) return;
    sendAdminWhatsappReply(replyInput, activeThreadId);
    setReplyInput("");
  };

  const handleQuickChip = (cmd: string) => {
    sendAdminWhatsappReply(cmd, activeThreadId);
  };

  return (
    <section className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            WhatsApp Admin Automation Panel
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={markAllMessagesRead}
            disabled={unreadWhatsappCount === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <CheckCheck className="h-3.5 w-3.5 text-blue-500" />
            <span>Mark All Read</span>
          </button>

          <button
            type="button"
            onClick={() => triggerDemoWhatsappAlert("visitor_hold")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <BellPlus className="h-3.5 w-3.5" />
            <span>+ Visitor Hold Alert</span>
          </button>

          <button
            type="button"
            onClick={() => triggerDemoWhatsappAlert("payment_slip")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            <Wallet className="h-3.5 w-3.5 text-emerald-600" />
            <span>+ Payment Slip Alert</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Messages</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {whatsappMessages.length}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              Unread Alerts
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
              {unreadWhatsappCount}
            </p>
          </div>
          <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white">
            Matches Sidebar
          </span>
        </div>

        <div className="rounded-2xl border border-blue-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Read (Blue Double-Tick)
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-600 tabular-nums">
              {readCount}
            </p>
          </div>
          <CheckCheck className="h-6 w-6 text-blue-500" />
        </div>
      </div>

      {/* WhatsApp Web-Style 2-Column Layout */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
        {/* Left Panel: Channels & Message Filter List */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col bg-white">
          {/* Filter Pills */}
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-wrap gap-1.5">
            {(
              [
                { key: "All", label: "All" },
                { key: "Unread", label: `Unread (${unreadWhatsappCount})` },
                { key: "Read", label: `Read (${readCount})` },
                { key: "Gate Alerts", label: "Gate Alerts" },
                { key: "Billing Bot", label: "Billing Bot" },
              ] as Array<{ key: InboxFilter; label: string }>
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setFilter(pill.key)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  filter === pill.key
                    ? "bg-emerald-600 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Unique Contact Threads (1 row per contact) */}
          <div className="flex-1 overflow-y-auto max-h-[500px] divide-y divide-slate-100">
            {filteredThreads.map((thread) => {
              const msg = thread.latestMessage;
              const isSelected = activeThread?.threadId === thread.threadId;
              const meta = getContactMeta(
                thread.displayMessage.senderName,
                thread.displayMessage.direction
              );
              const hasUnread = thread.unreadCount > 0;
              return (
                <button
                  key={thread.threadId}
                  type="button"
                  onClick={() => handleSelectThread(thread)}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-emerald-50/80"
                      : hasUnread
                      ? "bg-emerald-50/30 hover:bg-slate-50"
                      : "bg-white hover:bg-slate-50"
                  }`}
                >
                  {/* Contact Profile Avatar */}
                  <div className="relative shrink-0">
                    <div
                      className={`h-10 w-10 rounded-full flex items-center justify-center text-xs font-bold shadow-xs ${meta.bgClass}`}
                    >
                      {meta.isBot ? <Bot className="h-5 w-5" /> : meta.initials}
                    </div>
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs truncate ${
                          hasUnread
                            ? "font-bold text-slate-950"
                            : "font-semibold text-slate-700"
                        }`}
                      >
                        {thread.displayMessage.senderName}
                      </span>
                      <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                        {formatLocalTime(msg.timestamp)}
                      </span>
                    </div>

                    <p className="text-[10px] font-medium text-slate-400">
                      {meta.role} • {meta.phone}
                    </p>

                    <p
                      className={`mt-0.5 text-xs line-clamp-2 ${
                        hasUnread
                          ? "font-semibold text-slate-900"
                          : "text-slate-500"
                      }`}
                    >
                      {msg.text}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {thread.messages.length}{" "}
                        {thread.messages.length === 1 ? "msg" : "msgs"}
                      </span>

                      {hasUnread ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                          {thread.unreadCount} NEW
                        </span>
                      ) : (
                        <CheckCheck
                          className="h-4 w-4 text-blue-500"
                          aria-label="Read"
                        />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredThreads.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-500">
                No chats in this filter.
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Interactive Chat & Action View */}
        <div className="lg:col-span-7 flex flex-col bg-[#efeae2]">
          {/* WhatsApp Chat Header */}
          {(() => {
            const activeMeta = activeMessage
              ? getContactMeta(activeMessage.senderName, activeMessage.direction)
              : getContactMeta("Smart Parking AI Bot", "incoming");
            return (
              <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-10 w-10 rounded-full flex items-center justify-center text-xs font-bold ${activeMeta.bgClass}`}
                  >
                    {activeMeta.isBot ? (
                      <Bot className="h-5 w-5" />
                    ) : (
                      activeMeta.initials
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold text-white">
                        {activeMessage
                          ? activeMessage.senderName
                          : "Smart Parking AI Bot"}
                      </h3>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${activeMeta.badgeClass}`}
                      >
                        {activeMeta.role}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-400">
                      {activeMeta.phone} • Online
                    </p>
                  </div>
                </div>

                {activeMessage && (
                  <button
                    type="button"
                    onClick={() => toggleMessageReadStatus(activeMessage.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    <MailOpen className="h-3.5 w-3.5 text-emerald-400" />
                    <span>
                      {activeMessage.isRead ? "Mark as Unread" : "Mark as Read"}
                    </span>
                  </button>
                )}
              </div>
            );
          })()}

          {/* Chat Bubbles Stream */}
          <div
            ref={chatScrollRef}
            className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[390px]"
          >
            {chatStream.map((msg) => {
                const isOutgoing = msg.direction === "outgoing";
                const isFocused = activeMessage?.id === msg.id;
                return (
                  <div
                    key={msg.id}
                    onClick={() => handleSelectInboxItem(msg)}
                    className={`flex ${
                      isOutgoing ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-xs text-xs space-y-2 cursor-pointer transition-all ${
                        isOutgoing
                          ? "bg-[#d9fdd3] text-slate-900 rounded-tr-xs"
                          : "bg-white text-slate-900 rounded-tl-xs"
                      } ${isFocused ? "ring-2 ring-emerald-500/60" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] font-bold text-emerald-800">
                          {msg.senderName}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                          {msg.channel}
                        </span>
                      </div>

                      <p className="leading-relaxed text-slate-800 whitespace-pre-line">
                        {msg.text}
                      </p>

                      {/* Actionable Visitor Hold Buttons inside Bubble */}
                      {msg.channel === "Gate Alerts" &&
                        msg.actionStatus === "pending" && (
                          <div
                            className="pt-1 flex flex-wrap gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const res = handleWhatsappGateAction(
                                  msg.id,
                                  "approve"
                                );
                                onGateDecision?.(res);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>Approve & Open Gate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = handleWhatsappGateAction(
                                  msg.id,
                                  "reject"
                                );
                                onGateDecision?.(res);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Reject Entry</span>
                            </button>
                          </div>
                        )}

                      {msg.actionStatus === "approved" && (
                        <div className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Approved via WhatsApp</span>
                        </div>
                      )}

                      {msg.actionStatus === "rejected" && (
                        <div className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                          <XCircle className="h-3 w-3" />
                          <span>Rejected via WhatsApp</span>
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-1.5 text-[10px] text-slate-500">
                        <span className="tabular-nums">
                          {formatLocalTime(msg.timestamp)}
                        </span>
                        {msg.isRead || isOutgoing ? (
                          <CheckCheck className="h-3.5 w-3.5 text-blue-500" />
                        ) : (
                          <span className="font-bold text-emerald-600">
                            UNREAD
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Interactive Admin Command Bar */}
          <div className="p-3 bg-slate-100 border-t border-slate-200 space-y-2">
            {/* Quick-Command Chips */}
            <div className="flex flex-wrap gap-1.5">
              {["Today Summary", "Free Slots?", "Pending Bills?"].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleQuickChip(chip)}
                  className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Text Input + Send */}
            <form onSubmit={handleSendCommand} className="flex gap-2">
              <input
                type="text"
                value={replyInput}
                onChange={(e) => setReplyInput(e.target.value)}
                placeholder='Type admin command (e.g. "status", "slots", "summary", "billing")...'
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
