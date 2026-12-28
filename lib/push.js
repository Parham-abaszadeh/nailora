import webpush from 'web-push';

export async function notify(db, phone, title, body) {
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    const subs = await db.collection('subs').find({ phone }).toArray();
    const results = await Promise.all(subs.map(async ({ _id, sub }) => {
      try {
        await webpush.sendNotification(sub, JSON.stringify({ title, body }), { TTL: 86400, urgency: 'high', timeout: 5000 });
        return 1;
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) await db.collection('subs').deleteOne({ _id });
        else console.error(e);
        return 0;
      }
    }));
    return results.filter(Boolean).length;
  } catch (e) {
    console.error(e);
    return 0;
  }
}
