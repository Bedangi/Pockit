import { createIcons } from './icons.js';

export function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  const colors = type === 'error'
    ? 'bg-rose-900 text-white border-rose-700'
    : type === 'warning'
      ? 'bg-amber-900 text-white border-amber-700'
      : 'bg-slate-900 text-white border-slate-700';

  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-xs font-semibold animate-fade-in ${colors}`;
  toast.innerHTML = `
    <i data-lucide="${type === 'error' ? 'alert-triangle' : 'check-circle'}" class="w-4 h-4 text-emerald-400 shrink-0"></i>
    <span>${message}</span>
  `;
  container.appendChild(toast);
  createIcons();
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

export function customConfirm(title, message, onConfirm) {
  const modal = document.getElementById('confirm-modal');
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const cancelButton = document.getElementById('confirm-cancel-btn');
  const okButton = document.getElementById('confirm-ok-btn');
  const cleanup = () => {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    cancelButton.onclick = null;
    okButton.onclick = null;
  };

  cancelButton.onclick = cleanup;
  okButton.onclick = () => {
    cleanup();
    onConfirm();
  };
}

export function openModal(id) {
  const element = document.getElementById(id);
  if (!element) return;
  element.classList.remove('hidden');
  element.classList.add('flex');
  createIcons();
}

export function closeModal(id) {
  const element = document.getElementById(id);
  if (!element) return;
  element.classList.add('hidden');
  element.classList.remove('flex');
}
