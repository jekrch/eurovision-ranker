import classNames from 'classnames';
import React, { ReactNode, useEffect, useRef, useState, useCallback } from 'react';

import GlobalConfirmationModal from './GlobalConfirmationModal';
import { modalBackdrop, modalPanel } from './modalStyles';
import { useScrollLock } from '../../hooks/useScrollLock';

type ModalContainerProps = {
  isOpen: boolean;
  className?: string;
  closeBtnClassName?: string;
  /**
   * Leaves the corner close button out, for short prompts that close through
   * their own Cancel button. (Passing `hidden` through closeBtnClassName
   * doesn't work: it loses to the button's own display class.)
   */
  hideCloseButton?: boolean;
  onClose: () => void;
  children: ReactNode;
  closeWarning?: string;
  shouldCloseWarn?: boolean;
  /**
   * Optional decorative content rendered full-bleed inside the overlay, *behind* the
   * modal panel (over the dimmed backdrop). Pointer-transparent — e.g. the quiz's
   * results confetti. Fades in/out with the modal.
   */
  backdropContent?: ReactNode;
  /**
   * Another modal has been opened over this one (song details from the heat
   * map, say). The panel steps aside to the left and fades, ignores clicks,
   * and keeps its state, so coming back finds it as it was. Its backdrop stays,
   * so the page doesn't flash between the two.
   */
  covered?: boolean;
  /**
   * This modal sits over another one. It brings no backdrop of its own (the one
   * underneath is already dimmed), layers above it, and slides in from the
   * right, like a page pushed onto a stack.
   */
  stacked?: boolean;
  /**
   * How a stacked modal leaves: 'back' slides it out to the right, the way it
   * came in, uncovering the modal underneath; 'dismiss' sinks it away like any
   * other modal. Ignored when not stacked.
   */
  exit?: 'back' | 'dismiss';
};

/**
 * A shared modal component that provides a general style and standard
 * open/close functionality, using a custom confirmation modal for close warnings.
 *
 * @param props
 * @returns
 */
const Modal: React.FC<ModalContainerProps> = ({
  isOpen,
  className,
  closeBtnClassName,
  hideCloseButton = false,
  onClose,
  children,
  closeWarning,
  shouldCloseWarn = false,
  backdropContent,
  covered = false,
  stacked = false,
  exit = 'dismiss',
}: ModalContainerProps) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const [showModal, setShowModal] = useState(false);
  // false while the panel is on its way in or out, true once it has arrived
  const [entered, setEntered] = useState(false);
  // --- State for the confirmation modal ---
  const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);

  // prevent the page behind the modal from scrolling while it's open
  useScrollLock(isOpen);

  // --- Handle Close Attempt Logic ---
  const handleAttemptClose = useCallback(() => {
    // Check if warning is enabled and a message exists
    if (shouldCloseWarn && closeWarning) {
      // Open the confirmation modal instead of window.confirm
      setIsConfirmationOpen(true);
    } else {
      // No warning needed, close directly
      onClose();
    }
  }, [onClose, shouldCloseWarn, closeWarning]); // Dependencies

  // handler for confirming close from confirmation modal ---
  const handleConfirmClose = useCallback(() => {
    setIsConfirmationOpen(false); // close confirmation modal
    onClose(); // proceed with closing the main modal
  }, [onClose]);

  // handle for cancelling close from confirmation modal ---
  const handleCancelClose = useCallback(() => {
    setIsConfirmationOpen(false); // just close the confirmation modal
  }, []);

  // effects
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    if (isOpen) {
      setShowModal(false);
      setEntered(false);
      setShowModal(true);
      timeoutId = setTimeout(() => setEntered(true), 50);
    } else {
      // if the modal is closing, ensure the confirmation modal is also closed
      setIsConfirmationOpen(false);
      setEntered(false);
      timeoutId = setTimeout(() => setShowModal(false), 300);
    }

    return () => clearTimeout(timeoutId);
  }, [isOpen]); // only depend on isOpen for open/close animation trigger

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // don't close if the confirmation modal is open, or while another
      // modal is open over this one (its clicks land outside this panel)
      if (isConfirmationOpen || covered) {
        return;
      }
      // Ignore clicks within dropdowns
      if ((event.target as Element).closest('.dropdown-menu')) {
        return;
      }
      // ignore clicks on the floating/docked video player (portaled to
      // <body>, so it sits outside the modal's DOM subtree)
      if ((event.target as Element).closest('.er-video-player-root')) {
        return;
      }
      // check if click is outside the main modal content area
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        handleAttemptClose();
      }
    };

    // Add listener only when the main modal is intended to be open
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
    // Depend on isOpen, handleAttemptClose, and isConfirmationOpen
  }, [isOpen, handleAttemptClose, isConfirmationOpen, covered]);

  // render null if the parent indicates closed AND the fade-out is complete
  if (!showModal && !isOpen) return null;

  const visible = isOpen && showModal && entered;
  // where the panel waits before coming in, and where it goes when it leaves:
  // a stacked modal moves sideways (in from the right, back out to the right),
  // any other rises into place and sinks away
  const away =
    stacked && (isOpen || exit === 'back')
      ? 'opacity-0 translate-x-8'
      : 'opacity-0 translate-y-4 scale-95';
  const panelState = covered
    ? 'opacity-0 -translate-x-8 pointer-events-none'
    : visible
      ? 'opacity-100 translate-x-0 translate-y-0 scale-100'
      : away;

  return (
    <>
      <div
        className={classNames(
          'fixed inset-0 flex justify-center items-center transition-opacity duration-300',
          // a stacked modal shares the dimmed backdrop of the one underneath
          stacked ? 'z-[60]' : ['z-50', modalBackdrop],
          visible ? 'opacity-100' : 'opacity-0', // Control overlay visibility smoothly
          !isOpen && !showModal ? 'pointer-events-none' : '', // Prevent interaction when fully closed
        )}
        // prevent clicks on the overlay from triggering when confirmation is open
        onClick={isConfirmationOpen ? (e) => e.stopPropagation() : undefined}
      >
        {/* full-bleed decorative layer behind the panel, over the dimmed backdrop */}
        {backdropContent && (
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
            {backdropContent}
          </div>
        )}
        <div
          ref={modalRef}
          data-modal-content
          // a covered panel can't be tabbed into or read out either
          inert={covered || undefined}
          className={classNames(
            'relative z-10 bg-(--er-surface-secondary) m-4 max-h-[85vh] text-(--er-text-tertiary) p-6 max-w-lg w-full min-w-0 flex flex-col transform transition duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
            modalPanel,
            panelState,
            className,
          )}
        >
          {!hideCloseButton && (
            <button
              type="button"
              aria-label="Close modal"
              className={classNames(
                // z-10 keeps the button clickable over positioned modal content: it sits
                // before the content in the DOM, so anything positioned in there (a tab
                // strip, say) would otherwise paint over it
                'absolute top-3 right-3 z-10 text-(--er-text-subtle) bg-transparent hover:bg-white/10 hover:text-white rounded-full text-sm w-8 h-8 inline-flex justify-center items-center transition-colors duration-150 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-white/30',
                closeBtnClassName,
              )}
              data-modal-hide="default-modal"
              onClick={handleAttemptClose}
              // disable button while confirmation is showing
              disabled={isConfirmationOpen}
            >
              <svg
                className="w-3 h-3"
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 14 14"
              >
                <path
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="m1 1 6 6m0 0 6 6M7 7l6-6M7 7l-6 6"
                />
              </svg>
              <span className="sr-only">Close modal</span>
            </button>
          )}
          {children}
        </div>
      </div>

      {/* used for confirming whether the user wants to close*/}
      <GlobalConfirmationModal
        className="max-w-[22em]"
        isOpen={isConfirmationOpen}
        onClose={handleCancelClose}
        onConfirm={handleConfirmClose}
        message={closeWarning || ''}
      />
    </>
  );
};

export default Modal;
