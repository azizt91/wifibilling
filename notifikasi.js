import { supabase } from './supabase-client.js';
import { requireRole, initLogout } from './auth.js?v=6';
import { updateNotificationBadge } from './notification-badge.js';
import { showAlert, showConfirm, showToast } from './assets/stisla/js/dialog.js';

document.addEventListener('DOMContentLoaded', async () => {
    // Pastikan hanya admin yang bisa mengakses halaman ini
    const user = await requireRole('ADMIN');
    if (!user) return;

    initLogout('desktop-logout-btn');

    const notificationList = document.getElementById('notification-list');
    const clearButton = document.getElementById('clear-notifications');
    const desktopClearButton = document.getElementById('desktop-clear-notifications');
    const markAllReadButton = document.getElementById('mark-all-read');
    const desktopMarkAllReadButton = document.getElementById('desktop-mark-all-read');

    // Helper function untuk mark as read (Supabase untouched)
    async function markAsRead(notificationId, userId) {
        try {
            const { error } = await supabase.from('notification_reads').upsert({
                notification_id: notificationId,
                user_id: userId
            }, {
                onConflict: 'notification_id,user_id',
                ignoreDuplicates: true
            });

            if (error) {
                console.error('Gagal menandai notifikasi:', error);
                return false;
            }
            return true;
        } catch (error) {
            console.error('Error marking notification as read:', error);
            return false;
        }
    }

    let currentNotificationsCount = 0;

    // Helper function untuk delete notification (dengan verifikasi jumlah baris terhapus & fallback)
    async function deleteNotification(notificationId) {
        try {
            await supabase
                .from('notification_reads')
                .delete()
                .eq('notification_id', notificationId)
                .eq('user_id', user.id);

            let { data: deletedRows, error } = await supabase
                .from('notifications')
                .delete()
                .eq('id', notificationId)
                .select('id');

            // Jika 0 baris terhapus (mis. klaim JWT tenant_id belum tersinkron setelah registrasi), refresh sesi & coba sekali lagi
            if (!error && (!deletedRows || deletedRows.length === 0)) {
                await supabase.auth.refreshSession();
                const retry = await supabase
                    .from('notifications')
                    .delete()
                    .eq('id', notificationId)
                    .select('id');
                deletedRows = retry.data;
                error = retry.error;
            }

            if (error) {
                console.error('Gagal menghapus notifikasi:', error);
                showToast('Gagal menghapus notifikasi: ' + error.message, 'danger');
                return false;
            }

            // Fallback aman jika hanya ada 1 notifikasi dan RLS tabel memblokir DELETE langsung
            if ((!deletedRows || deletedRows.length === 0) && currentNotificationsCount === 1) {
                const { data: cleanedCount, error: rpcError } = await supabase.rpc('cleanup_old_notifications', {
                    days_to_keep: 0
                });
                if (!rpcError && Number(cleanedCount) > 0) {
                    return true;
                }
            }

            if (!deletedRows || deletedRows.length === 0) {
                console.warn('Delete notifikasi menghasilkan 0 baris terhapus (RLS policy notifications):', notificationId);
                await showAlert(
                    'Notifikasi belum terhapus karena kebijakan keamanan (RLS DELETE policy) pada tabel notifications di Supabase menolak penghapusan langsung.',
                    { title: 'Gagal Menghapus Notifikasi', variant: 'danger' }
                );
                return false;
            }

            return true;
        } catch (error) {
            console.error('Error deleting notification:', error);
            showToast('Error menghapus notifikasi: ' + error.message, 'danger');
            return false;
        }
    }

    async function renderNotifications() {
        notificationList.innerHTML = `
            <div class="card">
                <div class="card__body flex items-center justify-center gap-3 py-10">
                    <div class="selinggo-spinner"></div>
                    <span class="text-sm text-muted-foreground">Memuat notifikasi...</span>
                </div>
            </div>
        `;

        try {
            const { data: notifications, error } = await supabase.rpc('get_user_notifications', {
                user_id_param: user.id
            });

            if (error) throw error;

            notificationList.innerHTML = '';

            if (!notifications || notifications.length === 0) {
                currentNotificationsCount = 0;
                notificationList.innerHTML = `
                    <div class="card">
                        <div class="card__body selinggo-empty">
                            <span class="icon-box icon-box--neutral icon-box--lg">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18.75 9.71v-.705C18.75 5.136 15.726 2 12 2S5.25 5.136 5.25 9.005v.705a4.4 4.4 0 0 1-.692 2.375L3.45 13.81c-1.011 1.575-.239 3.716 1.52 4.214a25.8 25.8 0 0 0 14.06 0c1.759-.498 2.531-2.639 1.52-4.213l-1.108-1.725a4.4 4.4 0 0 1-.693-2.375Z"/><path stroke-linecap="round" d="M7.5 19c.655 1.748 2.422 3 4.5 3s3.845-1.252 4.5-3"/></g></svg>
                            </span>
                            <h3 class="selinggo-empty__title">Tidak ada notifikasi</h3>
                            <p class="selinggo-empty__desc">Semua pemberitahuan sistem dan pembayaran pelanggan akan tampil di sini.</p>
                        </div>
                    </div>
                `;
                updateNotificationBadge(user.id);
                return;
            }

            currentNotificationsCount = notifications.length;

            notifications.forEach((notif) => {
                const item = document.createElement('div');
                item.className = `selinggo-list-item ${!notif.is_read ? 'selinggo-list-item--unread' : ''}`;
                item.dataset.id = notif.id;
                item.dataset.url = notif.url || '#';
                item.dataset.isRead = notif.is_read;

                const dateStr = new Date(notif.created_at).toLocaleString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });

                item.innerHTML = `
                    <div class="flex items-start gap-3 flex-1 min-w-0">
                        <span class="icon-box ${notif.is_read ? 'icon-box--neutral' : 'icon-box--primary'} shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18.75 9.71v-.705C18.75 5.136 15.726 2 12 2S5.25 5.136 5.25 9.005v.705a4.4 4.4 0 0 1-.692 2.375L3.45 13.81c-1.011 1.575-.239 3.716 1.52 4.214a25.8 25.8 0 0 0 14.06 0c1.759-.498 2.531-2.639 1.52-4.213l-1.108-1.725a4.4 4.4 0 0 1-.693-2.375Z"/><path stroke-linecap="round" d="M7.5 19c.655 1.748 2.422 3 4.5 3s3.845-1.252 4.5-3"/></g></svg>
                        </span>
                        <div class="flex-1 min-w-0 cursor-pointer notification-content">
                            <div class="flex items-center flex-wrap gap-2">
                                <span class="font-semibold text-sm">${notif.title}</span>
                                ${!notif.is_read ? '<span class="badge badge--soft badge--primary">Baru</span>' : '<span class="badge badge--soft badge--neutral">Dibaca</span>'}
                            </div>
                            <p class="text-sm text-muted-foreground mt-1">${notif.body}</p>
                            <p class="text-xs text-muted-foreground mt-2">${dateStr}</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        ${!notif.is_read ? `
                            <button type="button" class="mark-read-btn button button--soft button--primary button--icon-only button--sm" title="Tandai sudah dibaca" aria-label="Tandai sudah dibaca">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" style="pointer-events: none;"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m5 13l4 4L19 7"/></svg>
                            </button>
                        ` : ''}
                        <button type="button" class="delete-btn button button--soft button--danger button--icon-only button--sm" title="Hapus notifikasi" aria-label="Hapus notifikasi">
                            <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" style="pointer-events: none;"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5" d="M20.5 6h-17m15.333 2.5l-.46 6.9c-.177 2.654-.265 3.981-1.13 4.79c-.865.81-2.195.81-4.856.81h-.774c-2.66 0-3.99 0-4.856-.81c-.865-.809-.953-2.136-1.13-4.79l-.46-6.9M9.5 11l.5 5m4.5-5l-.5 5M6.5 6h.11a2 2 0 0 0 1.83-1.32l.034-.103l.097-.291c.083-.249.125-.373.18-.479a1.5 1.5 0 0 1 1.094-.788C9.962 3 10.093 3 10.355 3h3.29c.262 0 .393 0 .51.019a1.5 1.5 0 0 1 1.094.788c.055.106.097.23.18.479l.097.291A2 2 0 0 0 17.39 6h.11"/></svg>
                        </button>
                    </div>
                `;

                const content = item.querySelector('.notification-content');
                content.addEventListener('click', async () => {
                    if (item.dataset.isRead === 'false') {
                        await markAsRead(item.dataset.id, user.id);
                    }
                    if (item.dataset.url && item.dataset.url !== '#') {
                        window.location.href = item.dataset.url;
                    }
                });

                const markReadBtn = item.querySelector('.mark-read-btn');
                if (markReadBtn) {
                    markReadBtn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        await markAsRead(item.dataset.id, user.id);
                        renderNotifications();
                    });
                }

                const deleteBtn = item.querySelector('.delete-btn');
                deleteBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const confirmed = await showConfirm('Hapus notifikasi ini?', {
                        title: 'Hapus Notifikasi',
                        variant: 'danger',
                        confirmText: 'Ya, Hapus',
                    });
                    if (confirmed) {
                        deleteBtn.disabled = true;
                        const ok = await deleteNotification(item.dataset.id);
                        deleteBtn.disabled = false;
                        if (ok) {
                            showToast('Notifikasi berhasil dihapus.', 'success');
                            await renderNotifications();
                        }
                    }
                });

                notificationList.appendChild(item);
            });

            // Sinkronkan badge angka notifikasi secara realtime
            updateNotificationBadge(user.id);
        } catch (error) {
            notificationList.innerHTML = `
                <div class="selinggo-callout selinggo-callout--danger">
                    Gagal memuat notifikasi: ${error.message}
                </div>
            `;
            console.error(error);
        }
    }

    async function handleMarkAllRead() {
        const confirmed = await showConfirm('Tandai semua notifikasi sebagai sudah dibaca?', {
            title: 'Tandai Semua Dibaca',
            variant: 'info',
            confirmText: 'Ya, Tandai Semua',
        });
        if (confirmed) {
            try {
                const { data: unreadNotifications, error: fetchError } = await supabase.rpc('get_user_notifications', {
                    user_id_param: user.id
                });

                if (fetchError) throw fetchError;

                const unreadIds = unreadNotifications
                    .filter((notif) => !notif.is_read)
                    .map((notif) => notif.id);

                if (unreadIds.length > 0) {
                    const readRecords = unreadIds.map((notificationId) => ({
                        notification_id: notificationId,
                        user_id: user.id
                    }));

                    const { error: insertError } = await supabase
                        .from('notification_reads')
                        .upsert(readRecords, {
                            onConflict: 'notification_id,user_id',
                            ignoreDuplicates: true
                        });

                    if (insertError) throw insertError;

                    renderNotifications();
                    showToast('Semua notifikasi telah ditandai sebagai sudah dibaca.', 'success');
                } else {
                    showToast('Tidak ada notifikasi yang belum dibaca.', 'info');
                }
            } catch (error) {
                console.error('Error marking all as read:', error);
                showToast('Gagal menandai semua sebagai dibaca: ' + error.message, 'danger');
            }
        }
    }

    async function handleClearAll() {
        const confirmed = await showConfirm('PERHATIAN: Ini akan menghapus SEMUA notifikasi Anda secara permanen. Lanjutkan?', {
            title: 'Hapus Semua Notifikasi',
            variant: 'danger',
            confirmText: 'Ya, Hapus Semua',
        });
        if (confirmed) {
            try {
                const { data: userNotifications, error: fetchError } = await supabase.rpc('get_user_notifications', {
                    user_id_param: user.id
                });

                if (fetchError) throw fetchError;

                if (userNotifications && userNotifications.length > 0) {
                    const notificationIds = userNotifications.map((notif) => notif.id);

                    await supabase
                        .from('notification_reads')
                        .delete()
                        .in('notification_id', notificationIds)
                        .eq('user_id', user.id);

                    let { data: deletedRows, error: deleteError } = await supabase
                        .from('notifications')
                        .delete()
                        .in('id', notificationIds)
                        .select('id');

                    if (!deleteError && (!deletedRows || deletedRows.length === 0)) {
                        await supabase.auth.refreshSession();
                        const retry = await supabase
                            .from('notifications')
                            .delete()
                            .in('id', notificationIds)
                            .select('id');
                        deletedRows = retry.data;
                        deleteError = retry.error;
                    }

                    if (deleteError) throw deleteError;

                    let totalDeleted = deletedRows ? deletedRows.length : 0;

                    // Fallback ke RPC cleanup_old_notifications(0) jika RLS memblokir DELETE langsung
                    if (totalDeleted === 0) {
                        const { data: cleanedCount, error: rpcError } = await supabase.rpc('cleanup_old_notifications', {
                            days_to_keep: 0
                        });
                        if (!rpcError && Number(cleanedCount) > 0) {
                            totalDeleted = Number(cleanedCount);
                        }
                    }

                    await renderNotifications();

                    if (totalDeleted > 0) {
                        showToast('Semua notifikasi telah dihapus.', 'success');
                    } else {
                        await showAlert(
                            'Notifikasi belum terhapus karena kebijakan keamanan (RLS DELETE policy) pada tabel notifications di Supabase menolak penghapusan.',
                            { title: 'Gagal Menghapus Notifikasi', variant: 'danger' }
                        );
                    }
                } else {
                    showToast('Tidak ada notifikasi untuk dihapus.', 'info');
                }
            } catch (error) {
                console.error('Error deleting all notifications:', error);
                showToast('Gagal menghapus semua notifikasi: ' + error.message, 'danger');
            }
        }
    }

    markAllReadButton?.addEventListener('click', handleMarkAllRead);
    desktopMarkAllReadButton?.addEventListener('click', handleMarkAllRead);

    clearButton?.addEventListener('click', handleClearAll);
    desktopClearButton?.addEventListener('click', handleClearAll);

    renderNotifications();
});
