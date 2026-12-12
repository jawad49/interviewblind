import { Alert, Platform } from 'react-native';

export interface DialogRequest {
  title: string;
  message: string;
  okText: string;
  /** null for a single-button notice. */
  cancelText: string | null;
  destructive: boolean;
  resolve: (ok: boolean) => void;
}

type Host = (req: DialogRequest) => void;
let host: Host | null = null;

/** The in-app glass dialog registers here; until then the browser's own dialogs are used. */
export function registerDialogHost(fn: Host): () => void {
  host = fn;
  return () => {
    if (host === fn) host = null;
  };
}

const DESTRUCTIVE = /delete|remove|reset|reveal|turn off/i;

/** Confirm dialog: the glass alert on web, the system alert on native. */
export function confirmAsync(title: string, message: string, okText = 'Continue'): Promise<boolean> {
  if (Platform.OS === 'web') {
    const h = host;
    if (h) {
      return new Promise((resolve) =>
        h({ title, message, okText, cancelText: 'Cancel', destructive: DESTRUCTIVE.test(okText), resolve }),
      );
    }
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: okText, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

export function notify(title: string, message = ''): void {
  if (Platform.OS === 'web') {
    if (host) host({ title, message, okText: 'OK', cancelText: null, destructive: false, resolve: () => undefined });
    else window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  else Alert.alert(title, message);
}
