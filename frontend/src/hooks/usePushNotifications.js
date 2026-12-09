import { useState, useEffect, useCallback } from 'react';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isIosDeviceNeedsA2hs() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isStandalone =
    window.navigator.standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches);
  return isIos && !isStandalone && !('PushManager' in window);
}

export function usePushNotifications() {
  const [permission, setPermission] = useState('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [pushStatus, setPushStatus] = useState('idle');
  const [pushError, setPushError] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('Notification' in window) {
      setPermission(Notification.permission);
      if (Notification.permission === 'denied') {
        setPushStatus('denied');
      }
    }

    if ('serviceWorker' in navigator && 'PushManager' in window) {
      navigator.serviceWorker
        .getRegistration('/sw.js')
        .then((reg) => (reg ? reg.pushManager.getSubscription() : null))
        .then((sub) => {
          if (sub) {
            setIsSubscribed(true);
            setPushStatus('subscribed');
          }
        })
        .catch(() => {});
    }
  }, []);

  const subscribeToPush = useCallback(async (token, BASE_URL = '') => {
    setPushError('');

    if (isIosDeviceNeedsA2hs()) {
      setPushStatus('ios_a2hs');
      return false;
    }

    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('unsupported');
      return false;
    }

    if (!token) {
      setPushStatus('login_required');
      return false;
    }

    setPushStatus('loading');

    let perm = typeof Notification !== 'undefined' ? Notification.permission : 'default';
    if (perm === 'default' && typeof Notification !== 'undefined') {
      try {
        perm = await Notification.requestPermission();
        setPermission(perm);
      } catch (err) {
        console.error(err);
      }
    }

    if (perm === 'denied') {
      setPushStatus('denied');
      return false;
    }

    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) {
        setPushStatus('error');
        setPushError('VAPID public key is not configured.');
        return false;
      }

      const sanitizedVapidKey = vapidPublicKey.replace(/^["'](.+)["']$/, '$1').trim();
      const convertedVapidKey = urlBase64ToUint8Array(sanitizedVapidKey);

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedVapidKey,
      });

      const apiUrl = BASE_URL || import.meta.env.VITE_API_URL || '';
      const response = await fetch(`${apiUrl}/api/notifications/subscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(subscription),
      });

      if (response.ok) {
        setIsSubscribed(true);
        setPushStatus('subscribed');
        return true;
      }

      const errorData = await response.json().catch(() => ({}));
      setPushStatus('error');
      setPushError(errorData.message || errorData.error || `HTTP ${response.status}`);
      return false;
    } catch (err) {
      console.error('Failed to subscribe to push notifications:', err);
      setPushStatus('error');
      setPushError(err.message || 'Subscription failed');
      return false;
    }
  }, []);

  const unsubscribeFromPush = useCallback(async (token, BASE_URL = '') => {
    setPushError('');
    setPushStatus('loading');
    try {
      let endpoint = null;
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js');
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe();
        }
      }

      if (token) {
        const apiUrl = BASE_URL || import.meta.env.VITE_API_URL || '';
        await fetch(`${apiUrl}/api/notifications/subscribe`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ endpoint }),
        });
      }

      setIsSubscribed(false);
      setPushStatus('idle');
      return true;
    } catch (err) {
      console.error('Failed to unsubscribe from push notifications:', err);
      setPushStatus('error');
      setPushError(err.message || 'Unsubscribe failed');
      return false;
    }
  }, []);

  return {
    permission,
    isSubscribed,
    pushStatus,
    pushError,
    subscribeToPush,
    unsubscribeFromPush,
  };
}
