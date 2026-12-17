import { createClient } from "npm:@supabase/supabase-js@2";
import { importPKCS8, SignJWT } from "npm:jose@5.9.6";

const ADMIN_URL = "https://gt-mecanique-auto.github.io/gt-mecanique-admin/";
const ADMIN_ORIGIN = "https://gt-mecanique-auto.github.io";

const corsHeaders = {
  "Access-Control-Allow-Origin": ADMIN_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const respond = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Missing required server configuration: " + name);
  return value;
}

const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function sendNotifications() {
  const projectId = requiredEnv("FIREBASE_PROJECT_ID");
  if (projectId !== "gt-mecanique-auto") {
    throw new Error("FIREBASE_PROJECT_ID does not match the configured Firebase project");
  }

  const supabase = createClient(
    requiredEnv("SUPABASE_URL"),
    requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
  );

  const { data: devices, error: devicesError } = await supabase
    .from("appareils_notifications")
    .select("id, token");

  if (devicesError) throw devicesError;
  if (!devices?.length) {
    return { attempted: 0, sent: 0, failed: 0, removed: 0 };
  }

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

  const authResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const auth = await authResponse.json().catch(() => ({}));

  if (!authResponse.ok || typeof auth.access_token !== "string") {
    console.error("Firebase OAuth failed", {
      status: authResponse.status,
      error: auth.error || "invalid_oauth_response",
    });
    throw new Error("Firebase authentication failed");
  }

  const endpoint =
    "https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send";
  const messageData = {
    title: "GT Mécanique Auto",
    body: "Une nouvelle demande de devis vient d'arriver.",
    url: ADMIN_URL,
  };

  async function sendToDevice(device: { id: string; token: string }) {
    let response: Response | null = null;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        response = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + auth.access_token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: {
              token: device.token,
              data: messageData,
              android: {
                priority: "HIGH",
                ttl: "86400s",
                notification: {
                  title: messageData.title,
                  body: messageData.body,
                },
              },
              webpush: {
                headers: { TTL: "86400", Urgency: "high" },
                notification: {
                  title: messageData.title,
                  body: messageData.body,
                  icon: ADMIN_URL + "icon-192.png",
                  badge: ADMIN_URL + "icon-192.png",
                },
                fcmOptions: { link: ADMIN_URL },
              },
            },
          }),
        });
      } catch (error) {
        console.error("FCM request failed", {
          message: error instanceof Error ? error.message : "Network error",
        });
        if (attempt < 2) {
          await wait(300 * (2 ** attempt));
          continue;
        }
        return { sent: false, removed: false };
      }

      if (response.ok || (response.status !== 429 && response.status < 500)) {
        break;
      }
      if (attempt < 2) await wait(300 * (2 ** attempt));
    }

    if (response?.ok) return { sent: true, removed: false };

    const failure = await response?.json().catch(() => ({})) ?? {};
    const errorStatus = failure?.error?.status || "FCM_SEND_FAILED";
    console.error("FCM send failed", {
      httpStatus: response?.status || 0,
      errorStatus,
    });

    let removed = false;
    if (errorStatus === "UNREGISTERED") {
      const { error: deleteError } = await supabase
        .from("appareils_notifications")
        .delete()
        .eq("id", device.id);

      if (deleteError) {
        console.error("Could not remove an unregistered FCM token", {
          error: deleteError.message,
        });
      } else {
        removed = true;
      }
    }

    return { sent: false, removed };
  }

  const results: Array<{ sent: boolean; removed: boolean }> = [];
  for (let offset = 0; offset < devices.length; offset += 10) {
    const batch = devices.slice(offset, offset + 10);
    results.push(...await Promise.all(batch.map(sendToDevice)));
  }

  return {
    attempted: devices.length,
    sent: results.filter((result) => result.sent).length,
    failed: results.filter((result) => !result.sent).length,
    removed: results.filter((result) => result.removed).length,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return respond({ error: "Méthode non autorisée." }, 405);
  }

  try {
    const payload = await req.json();
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return respond({ error: "Corps de requête invalide." }, 400);
    }

    const nom = String(payload.nom || "").trim();
    const telephone = String(payload.telephone || "").trim();
    const email = String(payload.email || "").trim();
    const typeVehicule = String(payload.type_vehicule || "").trim();
    const vehicule = String(payload.vehicule || "").trim();
    const message = String(payload.message || "").trim();

    if (!nom || !telephone || !email || !message) {
      return respond({ error: "Merci de remplir les champs obligatoires." }, 400);
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return respond({ error: "Adresse e-mail invalide." }, 400);
    }

    const supabase = createClient(
      requiredEnv("SUPABASE_URL"),
      requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
    );

    const { error: insertError } = await supabase.from("demandes").insert({
      nom,
      telephone,
      email,
      type_vehicule: typeVehicule,
      vehicule,
      message,
    });

    if (insertError) {
      console.error("Could not save request", {
        code: insertError.code,
        message: insertError.message,
      });
      return respond({ error: "Impossible d'enregistrer la demande." }, 500);
    }

    let notifications = {
      attempted: 0,
      sent: 0,
      failed: 0,
      removed: 0,
    };
    try {
      notifications = await sendNotifications();
    } catch (notificationError) {
      console.error("Notification dispatch failed", {
        message: notificationError instanceof Error
          ? notificationError.message
          : "Unknown notification error",
      });
      notifications = {
        attempted: 0,
        sent: 0,
        failed: 1,
        removed: 0,
      };
    }

    return respond({
      success: true,
      message: "Demande enregistrée.",
      notifications,
    });
  } catch (error) {
    console.error("Request processing failed", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
    return respond({ error: "Une erreur est survenue." }, 500);
  }
});
