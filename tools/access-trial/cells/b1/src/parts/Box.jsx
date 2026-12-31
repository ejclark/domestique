import React, { useId } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';

/**
 * A box over the page; put it in a DialogTrigger, after the button that opens it.
 * `asks` marks a question that has to be answered. The child is a function that gets `close`.
 */
export function Box({ title, line, asks = false, children }) {
  const lineId = useId();
  return (
    <ModalOverlay className="overlay">
      <Modal className="box-frame">
        <Dialog role={asks ? 'alertdialog' : 'dialog'} aria-describedby={lineId} className="box">
          {({ close }) => (
            <>
              <Heading slot="title" level={2} className="box-title">
                {title}
              </Heading>
              <p id={lineId} className="box-line">
                {line}
              </p>
              {children(close)}
            </>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
