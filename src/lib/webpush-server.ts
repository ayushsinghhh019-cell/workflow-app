import {
  sendNotification,
  setVapidDetails,
  type PushSubscription,
  type SendResult,
} from 'web-push';

export interface WebPushPayload {
  title: string;
  body: string;
  tag?: string;
  renotify?: boolean;
  url?: string;
  icon?: string;
  badge?: string;
}

export function getVapidConfig() {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:workflowai070@gmail.com').trim();
  return {
    publicKey,
    privateKey,
    subject,
    configured: Boolean(publicKey && privateKey),
  };
}

export async function sendWebPushNotification(
  subscription: PushSubscription,
  payload: WebPushPayload,
): Promise<SendResult> {
  const { publicKey, privateKey, subject, configured } = getVapidConfig();
  if (!configured) {
    throw new Error('VAPID keys are not configured on the server.');
  }

  setVapidDetails(subject, publicKey, privateKey);

  return sendNotification(
    subscription,
    JSON.stringify({
      icon: '/logo.png',
      badge: '/logo.png',
      url: '/',
      ...payload,
    }),
    { TTL: 3600 },
  );
}
