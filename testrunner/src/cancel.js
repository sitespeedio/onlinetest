// The tests that run on this testrunner, so that an admin can cancel one.
// Each testrunner gets the cancel message, and only the testrunner that
// runs the test has it here.
const runningTests = new Map();
const cancelledTests = new Set();

export const CANCELLED_REASON = 'Cancelled by an admin';

export function addRunningTest(id, stop) {
  runningTests.set(String(id), stop);
}

export function removeRunningTest(id) {
  runningTests.delete(String(id));
  cancelledTests.delete(String(id));
}

export function isCancelled(id) {
  return cancelledTests.has(String(id));
}

export async function cancelTest(id) {
  const stop = runningTests.get(String(id));
  if (!stop) return false;
  cancelledTests.add(String(id));
  await stop();
  return true;
}
