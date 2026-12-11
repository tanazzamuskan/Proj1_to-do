/**
 * Pure business rules for Daylist (no UI or database code).
 */

/**
 * Carry over any not-done task dated before `todayDate` (YYYY-MM-DD) to `todayDate`.
 * Keeps originalDate, description, times, and categoryId intact.
 * Safe to run multiple times (idempotent).
 * Returns a new array of updated task objects.
 */
function carryOverTasks(tasks, todayDate) {
  return tasks.map((task) => {
    if (task.status !== 'done' && task.date < todayDate) {
      return {
        ...task,
        date: todayDate,
        originalDate: task.originalDate || task.date
      };
    }
    return task;
  });
}

/**
 * Returns true if a task is overdue at `nowDate` (YYYY-MM-DD) and `nowTime` (HH:MM).
 * - Done tasks are never overdue.
 * - Tasks with no endTime are never overdue.
 * - Tasks dated before nowDate with an endTime are overdue.
 * - Tasks dated today are overdue once nowTime > endTime.
 */
function isTaskOverdue(task, nowDate, nowTime) {
  if (!task || task.status === 'done') return false;
  if (!task.endTime) return false;
  if (task.date < nowDate) return true;
  if (task.date > nowDate) return false;
  return nowTime > task.endTime;
}

module.exports = { carryOverTasks, isTaskOverdue };
