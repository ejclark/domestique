import React from 'react';
import {
  Button as AriaButton,
  Text,
  UNSTABLE_Toast as Toast,
  UNSTABLE_ToastContent as ToastContent,
  UNSTABLE_ToastQueue as ToastQueue,
  UNSTABLE_ToastRegion as ToastRegion,
} from 'react-aria-components';
import { Button } from './Button.jsx';
import { Icon } from './Icon.jsx';

const queue = new ToastQueue({ maxVisibleToasts: 1 });

/**
 * Shows a short message at the foot of the screen, in place of the one before it.
 * It waits while it is pointed at or focused. action: { label, onPress }.
 */
export function say(text, { action, seconds = 8 } = {}) {
  queue.clear();
  queue.add({ text, action }, { timeout: seconds * 1000 });
}

/** Where messages appear: put one on the page. */
export function Messages() {
  return (
    <ToastRegion queue={queue} aria-label="Messages" className="messages">
      {({ toast }) => (
        <Toast toast={toast} className="message">
          <ToastContent className="message-text">
            <Text slot="title">{toast.content.text}</Text>
          </ToastContent>
          {toast.content.action && (
            <Button
              onPress={() => {
                queue.close(toast.key);
                toast.content.action.onPress();
              }}
            >
              {toast.content.action.label}
            </Button>
          )}
          <AriaButton slot="close" aria-label="Close message" className="message-close">
            <Icon name="close" />
          </AriaButton>
        </Toast>
      )}
    </ToastRegion>
  );
}
