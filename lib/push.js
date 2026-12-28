
import * as webpush from "web-push";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT;

if (!publicKey || !privateKey || !subject) {
  throw new Error("Push notification environment variables are missing.");
}

webpush.setVapidDetails(subject, publicKey, privateKey);

export async function sendPushNotification(subscription, payload) {
  return webpush.sendNotification(
    subscription,
    JSON.stringify(payload)
  );
}

export { publicKey };
