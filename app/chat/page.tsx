"use client";

import { useEffect } from "react";
import Script from "next/script";

/* Chat page. Twilio Flex Webchat 3.x (Flex Conversations).
   12/16/2026: replaces Flex WebChat 2.9.3 + public/chat.js. Twilio retired the legacy
   endpoint that version used (flex-api.twilio.com/v1/WebChannels now returns 404). */

// Created in Twilio Console > Flex > Channel management > Webchat. Public value, not a secret.
const DEPLOYMENT_KEY = process.env.NEXT_PUBLIC_TWILIO_WEBCHAT_DEPLOYMENT_KEY;
// Where the 3.x widget keeps its session ({ token, conversationSid, expiration }).
const SESSION_KEY = "TWILIO_WEBCHAT_WIDGET";
const IDLE_MINUTES = 10; // John, 10/27/2026

function conversationSid(): string | undefined {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null")?.conversationSid;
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
}

export default function Chat() {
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
      <Script
        src="https://media.twiliocdn.com/sdk/js/webchat-v3/releases/3.4.0/webchat.min.js"
        onReady={startWebchat}
      />
    </>
  );
}
