interface ModalOptions {
    title?: string;
    message?: string;
    variant?: 'success' | 'error';
}

declare global {
    interface Window {
        AppModal?: {
            show(options?: ModalOptions): void;
            hide(): void;
        };
    }
}

(function () {
    const modalId = 'app-modal-root';

    function ensureModalRoot() {
        let modalRoot = document.getElementById(modalId);

        if (modalRoot) {
            return modalRoot;
        }

        modalRoot = document.createElement('div');
        modalRoot.id = modalId;
        modalRoot.className = 'app-modal-root';
        modalRoot.setAttribute('aria-live', 'polite');
        modalRoot.setAttribute('aria-atomic', 'true');
        modalRoot.innerHTML = `
      <div class="app-modal" role="alert" aria-labelledby="app-modal-title" aria-describedby="app-modal-message" hidden>
        <div class="app-modal-header">
          <div class="app-modal-title-group">
            <img class="app-modal-icon" alt="" aria-hidden="true" />
            <h3 class="app-modal-title" id="app-modal-title">Error</h3>
          </div>
          <button type="button" class="app-modal-close" aria-label="Close modal window">X</button>
        </div>
        <p class="app-modal-message" id="app-modal-message"></p>
      </div>
    `;

        document.body.appendChild(modalRoot);

        const closeButton = modalRoot.querySelector<HTMLButtonElement>('.app-modal-close');
        if (!closeButton) {
            throw new Error('Modal close button was not created');
        }
        closeButton.addEventListener('click', () => {
            hideModal();
        });

        return modalRoot;
    }

    function hideModal() {
        const modalRoot = document.getElementById(modalId);

        if (!modalRoot) {
            return;
        }

        const modal = modalRoot.querySelector<HTMLDivElement>('.app-modal');

        if (modal) {
            modal.hidden = true;
            modal.dataset.variant = '';
        }

        modalRoot.classList.remove('visible');
    }

    function showModal({ title = 'Error', message = '', variant = 'error' }: ModalOptions = {}) {
        const modalRoot = ensureModalRoot();
        const modal = modalRoot.querySelector<HTMLDivElement>('.app-modal');
        const titleElement = modalRoot.querySelector<HTMLHeadingElement>('.app-modal-title');
        const iconElement = modalRoot.querySelector<HTMLImageElement>('.app-modal-icon');
        const messageElement = modalRoot.querySelector<HTMLParagraphElement>('.app-modal-message');

        if (!modal || !titleElement || !iconElement || !messageElement) {
            return;
        }

        modal.dataset.variant = variant;
        modal.hidden = false;
        titleElement.textContent = title;
        iconElement.src = variant === 'success' ? '/icons/success.svg' : '/icons/error.svg';
        iconElement.alt = '';
        messageElement.textContent = message;
        modalRoot.classList.add('visible');
    }

    window.AppModal = {
        show: showModal,
        hide: hideModal,
    };
})();

export {};
