const test = require('node:test');
const assert = require('node:assert/strict');
const { carryOverTasks, isTaskOverdue } = require('./rules');

test('yesterday task not done carries over to today, done task stays on yesterday', () => {
  const tasks = [
    { id: '1', title: 'Unfinished', status: 'todo', date: '2026-12-10', originalDate: '2026-12-10', endTime: '14:00' },
    { id: '2', title: 'Finished', status: 'done', date: '2026-12-10', originalDate: '2026-12-10', endTime: '10:00' }
  ];

  const result = carryOverTasks(tasks, '2026-12-11');
  assert.equal(result[0].date, '2026-12-11');
  assert.equal(result[0].originalDate, '2026-12-10');
  assert.equal(result[1].date, '2026-12-10');
});

test('task carried across three days keeps its originalDate', () => {
  let tasks = [
    { id: '1', title: 'Multi-day', status: 'todo', date: '2026-12-08', originalDate: '2026-12-08', endTime: '' }
  ];

  tasks = carryOverTasks(tasks, '2026-12-09');
  tasks = carryOverTasks(tasks, '2026-12-10');
  tasks = carryOverTasks(tasks, '2026-12-11');

  assert.equal(tasks[0].date, '2026-12-11');
  assert.equal(tasks[0].originalDate, '2026-12-08');
});

test('running carry-over twice is safe with no duplicates or changes', () => {
  const tasks = [
    { id: '1', title: 'Task A', status: 'todo', date: '2026-12-10', originalDate: '2026-12-10', endTime: '09:00' }
  ];

  const first = carryOverTasks(tasks, '2026-12-11');
  const second = carryOverTasks(first, '2026-12-11');

  assert.equal(second.length, 1);
  assert.deepEqual(second, first);
});

test('task with no end time never turns overdue', () => {
  const task = { id: '1', title: 'No end', status: 'todo', date: '2026-12-11', originalDate: '2026-12-09', endTime: '' };
  assert.equal(isTaskOverdue(task, '2026-12-11', '23:59'), false);
});

test('overdue checks end time, done status, and carried-over tasks', () => {
  const task = { id: '1', title: 'Timed', status: 'todo', date: '2026-12-11', originalDate: '2026-12-10', endTime: '10:30' };
  assert.equal(isTaskOverdue(task, '2026-12-11', '10:29'), false);
  assert.equal(isTaskOverdue(task, '2026-12-11', '10:30'), false);
  assert.equal(isTaskOverdue(task, '2026-12-11', '10:31'), true);

  const doneTask = { ...task, status: 'done' };
  assert.equal(isTaskOverdue(doneTask, '2026-12-11', '10:31'), false);
});
