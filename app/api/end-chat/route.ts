import { NextResponse } from "next/server";
import twilio from "twilio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Called by app/chat/page.tsx when the visitor goes idle or closes the tab.
// Finds every TaskRouter task for the conversation and closes its Flex interaction
// channel, so agents never pick up a dead chat.
//   pending / reserved -> task closed outright (nobody has it yet)
//   assigned           -> wrapping             (agent sees wrap-up, clicks Complete)
// ponytail: the conversation SID (CH + 32 hex, unguessable) is the only auth. Add a
// signed session token if that ever proves insufficient.
export async function POST(req: Request) {
  let conversationSid = "";
  try {
    conversationSid = String(JSON.parse(await req.text()).conversationSid ?? "");
  } catch {
    /* fall through to validation */
  }
  if (!/^CH[0-9a-f]{32}$/.test(conversationSid)) {
    return NextResponse.json({ error: "bad conversationSid" }, { status: 400 });
  }

  const client = twilio(process.env.TWILIO_API_KEY, process.env.TWILIO_API_SECRET, {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
  });
  const [workspace] = await client.taskrouter.v1.workspaces.list({ limit: 1 });
  const tasks = await client.taskrouter.v1
    .workspaces(workspace.sid)
    .tasks.list({ evaluateTaskAttributes: `conversationSid == '${conversationSid}'` });

  const results = [];
  for (const task of tasks) {
    const open = ["pending", "reserved", "assigned"].includes(task.assignmentStatus);
    const { flexInteractionSid, flexInteractionChannelSid } = JSON.parse(task.attributes);
    if (open && flexInteractionSid && flexInteractionChannelSid) {
      await client.flexApi.v1
        .interaction(flexInteractionSid)
        .channels(flexInteractionChannelSid)
        .update({
          status: "closed",
          // Without routing the task goes to wrapping; with it the task is closed outright.
          ...(task.assignmentStatus === "assigned" ? {} : { routing: { status: "closed" } }),
        });
    }
    results.push({ task: task.sid, was: task.assignmentStatus, closed: open });
  }
  return NextResponse.json({ ok: true, conversationSid, results });
}
