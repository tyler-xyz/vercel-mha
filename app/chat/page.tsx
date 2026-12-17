"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { CHAT_HOURS, isChatOpen } from "@/lib/chat-hours";

/* Chat page. Twilio Flex Webchat 3.x (Flex Conversations).
   12/16/2026: replaces Flex WebChat 2.9.3 + public/chat.js. Twilio retired the legacy
   endpoint that version used (flex-api.twilio.com/v1/WebChannels now returns 404). */

// Created in Twilio Console > Flex > Channel management > Webchat. Public value, not a secret.
const DEPLOYMENT_KEY = process.env.NEXT_PUBLIC_TWILIO_WEBCHAT_DEPLOYMENT_KEY;
// Where the 3.x widget keeps its session ({ token, conversationSid, expiration }).
const SESSION_KEY = "TWILIO_WEBCHAT_WIDGET";
const IDLE_MINUTES = 10; // John, 10/27/2026

// The conversation of a chat still in progress. An expired session does not count: the widget
// ignores it too, and a stale one must not bring the chat window back after hours.
function conversationSid(): string | undefined {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (!session?.conversationSid || Date.now() >= new Date(session.expiration).getTime()) return undefined;
    return session.conversationSid;
  } catch {
    return undefined;
  }
}

// Tell the server to end the Flex task, then forget the session so a reload starts clean.
// sendBeacon survives page unload.
function endChat(reason: string) {
  const sid = conversationSid();
  if (!sid) return;
  navigator.sendBeacon(
    "/api/end-chat",
    new Blob([JSON.stringify({ conversationSid: sid, reason })], { type: "application/json" }),
  );
  localStorage.removeItem(SESSION_KEY);
}

function startWebchat() {
  (window as any).Twilio.initWebchat({
    deploymentKey: DEPLOYMENT_KEY,
    appStatus: "open",
    // No form fields: the visitor stays anonymous and only presses the start button.
    disablePreEngagementForm: true,
    preEngagementConfig: {
      title: "Welcome to JustTellOne.org's Chat",
      submitLabel: "Start chat",
      fields: [],
    },
    context: { friendlyName: "User" + Math.floor(Math.random() * 1000) },
  });
  // The visitor already pressed our Start chat button, so press the widget's own for them.
  // ponytail: the hosted widget has no "start" call, so this clicks its button by test id.
  // If a Twilio update renames it, the visitor just sees the widget's button and presses it.
  const root = document.getElementById("twilio-webchat-widget-root");
  if (!root || conversationSid()) return;
  const press = new MutationObserver(() => {
    const button = root.querySelector<HTMLButtonElement>('[data-testid="pre-engagement-start-chat-button"]');
    if (!button) return;
    press.disconnect();
    button.click();
  });
  press.observe(root, { childList: true, subtree: true });
  setTimeout(() => press.disconnect(), 10000);
}

const card = "relative z-10 mx-4 max-w-xl rounded-lg bg-white p-6 text-center shadow-lg sm:p-8";

export default function Chat() {
  // null until the browser has checked the clock, so the server never guesses.
  const [open, setOpen] = useState<boolean | null>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    // A chat already in progress stays on screen, even after closing time.
    if (conversationSid()) setStarted(true);
    const check = () => setOpen(isChatOpen());
    check();
    const tick = setInterval(check, 60 * 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!conversationSid()) return reset();
        endChat("Visitor's session ended due to inactivity");
        alert("Your chat session has been ended due to inactivity");
        location.reload();
      }, IDLE_MINUTES * 60 * 1000);
    };
    const events = ["click", "keydown", "scroll", "mousemove", "touchstart", "touchmove"];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    // A message from either side is activity: a live chat must never time out mid-reply.
    // ponytail: the hosted widget exposes no message event, so any change inside it counts.
    // If the widget ever redraws on its own and the idle timeout stops firing, narrow this.
    const root = document.getElementById("twilio-webchat-widget-root");
    const observer = new MutationObserver(reset);
    if (root) observer.observe(root, { childList: true, subtree: true });
    reset();

    // ponytail: beforeunload only (not pagehide), because iOS fires pagehide when a visitor
    // merely switches apps and that must not end their chat.
    const onLeave = () => endChat("Visitor closed the chat window");
    window.addEventListener("beforeunload", onLeave);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      events.forEach((e) => window.removeEventListener(e, reset));
      window.removeEventListener("beforeunload", onLeave);
    };
  }, []);

  if (!DEPLOYMENT_KEY) {
    return <p style={{ position: "relative", padding: 24, textAlign: "center" }}>Chat is temporarily unavailable.</p>;
  }
  return (
    <>
      <div id="twilio-webchat-widget-root" />
      {started ? (
        <>
          {/* The chat window is fixed to the lower right and fills a phone screen. Keep this
              note clear of it: hidden on phones, shifted left of the window on wider screens. */}
          <div className={`${card} hidden md:mr-[380px] md:block`}>
            <h1 className="text-2xl font-semibold">Your chat is open</h1>
            <p className="mt-3">
              Type your message in the chat window and a Youth Peer Advocate will be with you shortly.
            </p>
          </div>
          <Script
            src="https://media.twiliocdn.com/sdk/js/webchat-v3/releases/3.4.0/webchat.min.js"
            onReady={startWebchat}
          />
        </>
      ) : open ? (
        <div className={card}>
          <h1 className="text-2xl font-semibold">Chat with a Youth Peer Advocate</h1>
          <button
            onClick={() => setStarted(true)}
            className="mt-6 min-h-[56px] w-full rounded-lg bg-[#244C5A] px-10 py-4 text-xl font-semibold text-white transition-colors hover:bg-[#1976d2] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#009DDC] sm:w-auto"
          >
            Start chat
          </button>
        </div>
      ) : open === false ? (
        <div className={card}>
          <h1 className="text-2xl font-semibold">The chat line is closed right now</h1>
          <p className="mt-3">Chat is available {CHAT_HOURS.label}.</p>
          <p className="mt-6">
            If you or someone you know requires immediate assistance, here are some resources you can reach out to:
          </p>
          <p className="mt-3">
            Call <a className="font-semibold underline" href="tel:988">988</a> for Crisis Services, or{" "}
            <a className="font-semibold underline" href="tel:911">911</a> for an Emergency Response Team.
          </p>
          <p className="mt-3">
            For Spectrum Cares Crisis Services call{" "}
            <a className="font-semibold underline" href="tel:+17168824357">(716) 882-HELP (4357)</a>.
          </p>
        </div>
      ) : null}
    </>
  );
}
