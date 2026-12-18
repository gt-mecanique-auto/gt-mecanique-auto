import { createClient } from "npm:@supabase/supabase-js@2";
import { importPKCS8, SignJWT } from "npm:jose@5.9.6";

const ADMIN_URL = "https://gt-mecanique-auto.github.io/gt-mecanique-admin/";
const REMINDER_INTERVAL_MS = 12 * 60 * 60 * 1000;
const CRON_SECRET_HEADER = "x-quote-reminder-secret";

const respond = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Missing required server configuration: " + name);
  return value;
}

const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const projectId = requiredEnv("FIREBASE_PROJECT_ID");
if (projectId !== "gt-mecanique-auto") {
  throw new Error("FIREBASE_PROJECT_ID does not match the configured Firebase project");
}

const supabase = createClient(
  requiredEnv("SUPABASE_URL"),
  requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } },
);

async function validateCronSecret(candidate: string) {
  const { data, error } = await supabase.rpc("is_quote_reminder_cron_secret", {
    candidate_secret: candidate,
  });

  if (error) {
    console.error("Reminder authorization check failed", { message: error.message });
    return false;
  }

  return data === true;
}

async function getFirebaseAccessToken() {
  const clientEmail = requiredEnv("FIREBASE_CLIENT_EMAIL");
  const privateKey = requiredEnv("FIREBASE_PRIVATE_KEY").replace(/\\n/g, "\n");
  const privateKeyId = requiredEnv("FIREBASE_PRIVATE_KEY_ID");
  const key = await importPKCS8(privateKey, "RS256");

  const assertion = await new SignJWT({
    scope: "https://www.googleapis.com/auth/firebase.messaging",
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT", kid: privateKeyId })
    .setIssuer(clientEmail)
    .setSubject(clientEmail)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok || typeof result.access_token !== "string") {
    console.error("Firebase OAuth failed", {
      status: response.status,
      error: result.error || "invalid_oauth_response",
    });
    throw new Error("Firebase authentication failed");
  }

  return result.access_token as string;
}

async function sendToDevice(
  device: { id: string; token: string },
  accessToken: string,
  title: string,
  body: string,
) {
  const endpoint =
    "https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send";
  let response: Response | null = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token: device.token,
            data: { title, body, url: ADMIN_URL },
            android: {
              priority: "HIGH",
              ttl: "43200s",
              notification: { title, body },
            },
            webpush: {
              headers: { TTL: "43200", Urgency: "high" },
              notification: {
                title,
                body,
                icon: ADMIN_URL + "icon-192.png",
                badge: ADMIN_URL + "icon-192.png",
              },
              fcmOptions: { link: ADMIN_URL },
            },
          },
        }),
      });
    } catch (error) {
      console.error("Reminder FCM request failed", {
        message: error instanceof Error ? error.message : "Network error",
      });
      if (attempt < 2) {
        await wait(300 * (2 ** attempt));
        continue;
      }
      return false;
    }

    if (response.ok || (response.status !== 429 && response.status < 500)) break;
    if (attempt < 2) await wait(300 * (2 ** attempt));
  }

  if (response?.ok) return true;

  const failure = await response?.json().catch(() => ({})) ?? {};
  const errorStatus = failure?.error?.status || "FCM_SEND_FAILED";
  console.error("Reminder FCM send failed", {
    httpStatus: response?.status || 0,
    errorStatus,
  });

  if (errorStatus === "UNREGISTERED") {
    const { error } = await supabase
      .from("appareils_notifications")
      .delete()
      .eq("id", device.id);

    if (error) {
      console.error("Could not remove an unregistered FCM token", {
        error: error.message,
      });
    }
  }

  return false;
}

async function sendUnreadRequestReminder() {
  const now = new Date();
  const { data: requests, error: requestsError } = await supabase
    .from("demandes")
    .select("id")
    .is("lu_le", null)
    .lte("prochaine_notification_le", now.toISOString())
    .order("prochaine_notification_le", { ascending: true })
    .limit(500);

  if (requestsError) throw requestsError;
  if (!requests?.length) return { due: 0, attempted: 0, sent: 0 };

  const { data: devices, error: devicesError } = await supabase
    .from("appareils_notifications")
    .select("id, token");

  if (devicesError) throw devicesError;
  if (!devices?.length) {
    return { due: requests.length, attempted: 0, sent: 0 };
  }

  const title = "Demandes de devis à lire";
  const body = requests.length === 1
    ? "Une demande de devis attend toujours d'être consultée."
    : requests.length + " demandes de devis attendent toujours d'être consultées.";
  const accessToken = await getFirebaseAccessToken();
  const results: boolean[] = [];

  for (let offset = 0; offset < devices.length; offset += 10) {
    const batch = devices.slice(offset, offset + 10);
    results.push(...await Promise.all(
      batch.map(device => sendToDevice(device, accessToken, title, body)),
    ));
  }

  const sent = results.filter(Boolean).length;
  if (sent > 0) {
    const nextReminderAt = new Date(Date.now() + REMINDER_INTERVAL_MS).toISOString();
    const requestIds = requests.map(request => request.id);
    const { error: updateError } = await supabase
      .from("demandes")
      .update({ prochaine_notification_le: nextReminderAt })
      .in("id", requestIds)
      .is("lu_le", null);

    if (updateError) throw updateError;
  }

  return { due: requests.length, attempted: devices.length, sent };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return respond({ error: "Méthode non autorisée." }, 405);
  }

  const cronSecret = req.headers.get(CRON_SECRET_HEADER) || "";
  if (!cronSecret || !await validateCronSecret(cronSecret)) {
    return respond({ error: "Accès refusé." }, 401);
  }

  try {
    const result = await sendUnreadRequestReminder();
    return respond({ success: true, ...result });
  } catch (error) {
    console.error("Unread request reminder failed", {
      message: error instanceof Error ? error.message : "Unknown notification error",
    });
    return respond({ error: "Impossible d'envoyer les rappels de demandes non lues." }, 500);
  }
});
