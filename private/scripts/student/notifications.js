const list = document.querySelector('#notification-list');
const markAll = document.querySelector('#mark-all-read');
const memberEmail = document.querySelector('#member-email');
let notifications = [];

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.method ? { 'X-Requested-With': 'BOSES-Client' } : {}),
      ...options.headers,
    },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not load notifications.');
  return result;
}

function updateUnreadState() {
  const unread = notifications.filter((item) => !item.is_read).length;
  markAll.disabled = unread === 0;
  const badge = document.querySelector('[data-notification-badge]');
  if (badge) {
    badge.textContent = String(unread);
    badge.hidden = unread === 0;
  }
}

async function markNotificationRead(item, card, button) {
  button.disabled = true;
  card.querySelector('.notification-action-error')?.remove();
  try {
    await api(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PATCH' });
    item.is_read = true;
    card.classList.remove('is-unread');
    button.remove();
    updateUnreadState();
  } catch (error) {
    button.disabled = false;
    const message = document.createElement('p');
    message.className = 'form-message is-error notification-action-error';
    message.textContent = error.message;
    card.querySelector('.notification-card-copy').append(message);
  }
}

async function loadNotifications() {
  markAll.disabled = true;
  try {
    const session = await api('/api/me');
    if (memberEmail) memberEmail.textContent = session.email || '—';
    const result = await api('/api/notifications');
    if (!result.notifications.length) {
      notifications = [];
      updateUnreadState();
      list.innerHTML = '<p class="empty-state">You have no notifications.</p>';
      return;
    }
    notifications = result.notifications;
    updateUnreadState();
    list.replaceChildren(...notifications.map((item) => {
      const card = document.createElement('article');
      card.className = `notification-card${item.is_read ? '' : ' is-unread'}`;
      const hasDetailsLink = !item.portal_insight_id
        && !(item.kind === 'status_update' && item.title === 'Report status updated');
      const detailsLink = hasDetailsLink
        ? `<a class="button button-small" href="${item.link}">View details</a>`
        : '';
      card.innerHTML = `<div class="notification-card-copy"><strong>${item.title}</strong><p>${item.body}</p><time>${new Date(item.created_at).toLocaleString()}</time></div>${detailsLink}`;
      const link = card.querySelector('a');
      const actions = document.createElement('div');
      actions.className = 'notification-card-actions';
      link?.addEventListener('click', async () => {
        if (!item.is_read) await api(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PATCH' }).catch(() => {});
      });
      if (link) actions.append(link);
      if (!item.is_read) {
        const markRead = document.createElement('button');
        markRead.className = 'button button-small button-muted';
        markRead.type = 'button';
        markRead.textContent = 'Mark as read';
        markRead.addEventListener('click', () => markNotificationRead(item, card, markRead));
        actions.append(markRead);
      }
      if (actions.childElementCount) card.append(actions);
      return card;
    }));
  } catch (error) {
    list.innerHTML = `<p class="form-message is-error">${error.message}</p>`;
    markAll.disabled = true;
  }
}

markAll?.addEventListener('click', async () => {
  markAll.disabled = true;
  try {
    const result = await api('/api/notifications');
    await Promise.all(result.notifications
      .filter((item) => !item.is_read)
      .map((item) => api(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PATCH' })));
    await loadNotifications();
  } catch (error) {
    list.innerHTML = `<p class="form-message is-error">${error.message}</p>`;
  }
});

loadNotifications();
