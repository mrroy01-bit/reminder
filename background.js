// Background Service Worker - handles alarms and notifications

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const alarmName = alarm.name;

  // Get tasks from storage
  const result = await chrome.storage.local.get(['tasks']);
  const tasks = result.tasks || [];

  const task = tasks.find(t => t.id === alarmName);
  if (!task) return;

  // Show notification
  chrome.notifications.create(`notif_${task.id}`, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: '⏰ Task Reminder!',
    message: task.title,
    contextMessage: task.note ? task.note : 'Time to complete your task!',
    priority: 2,
    requireInteraction: true
  });

  // Mark task as notified
  const updatedTasks = tasks.map(t => {
    if (t.id === alarmName) {
      return { ...t, notified: true, status: 'done' };
    }
    return t;
  });

  await chrome.storage.local.set({ tasks: updatedTasks });
});

// Handle notification click
chrome.notifications.onClicked.addListener((notificationId) => {
  chrome.notifications.clear(notificationId);
});

// On install
chrome.runtime.onInstalled.addListener(() => {
  console.log('Task Reminder Pro installed!');
});
